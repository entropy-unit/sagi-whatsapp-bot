import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getJSON, setJSON, addToIndex, readIndex, redisCommand } from "./redis.js";

export const normalizePhone = value => String(value || "").replace(/\D/g, "");
const hashKey = value => createHash("sha256").update(String(value).trim().toUpperCase()).digest("hex");

function sameSecret(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const left = Buffer.from(a.trim());
  const right = Buffer.from(b.trim());
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

export async function verifyMainLicense(phoneValue, serialValue) {
  const phone = normalizePhone(phoneValue);
  const serial = String(serialValue || "").trim();
  if (phone.length < 8 || phone.length > 15 || !serial) {
    return { ok: false, status: 400, message: "Phone and main license serial are required" };
  }

  const ownerPhone = normalizePhone(process.env.OWNER_PHONE);
  const ownerSerial = process.env.OWNER_SERIAL || "";
  if (ownerPhone && ownerSerial &&
      sameSecret(phone, ownerPhone) &&
      sameSecret(serial.toLowerCase(), ownerSerial.toLowerCase())) {
    return { ok: true, phone, owner: true, expiresAt: null, license: null };
  }

  let license = await getJSON(`saga:license:${phone}`);
  if (!license) license = await getJSON(`saga:license:+${phone}`);
  if (!license || !sameSecret(String(license.serial || "").toLowerCase(), serial.toLowerCase())) {
    return { ok: false, status: 403, message: "Main license not found or inactive" };
  }
  if (license.status && license.status !== "active") {
    return { ok: false, status: 403, message: "Main license is not active" };
  }
  const expiresAt = license.expiresAt == null ? null : Number(license.expiresAt);
  if (expiresAt !== null && (!Number.isFinite(expiresAt) || Date.now() >= expiresAt)) {
    return { ok: false, status: 403, message: "Main license expired" };
  }
  return { ok: true, phone, owner: false, expiresAt, license };
}

export async function activatePremium({ phone, premiumKey, mainExpiresAt }) {
  const cleanPhone = normalizePhone(phone);
  const cleanKey = String(premiumKey || "").trim().toUpperCase();
  if (!/^SAGI-[A-F0-9]{8}-[A-F0-9]{8}$/.test(cleanKey)) {
    return { ok: false, status: 400, message: "Invalid Premium License ID format" };
  }
  const keyHash = hashKey(cleanKey);
  const keyName = `saga:premium:key:${keyHash}`;
  const userName = `saga:premium:user:${cleanPhone}`;
  const now = Date.now();
  const expiresAt = mainExpiresAt == null ? null : mainExpiresAt;
  const premiumUser = {
    phone: cleanPhone,
    status: "active",
    credits: 50,
    totalCredits: 50,
    activatedAt: now,
    expiresAt,
    mainExpiresAt: expiresAt
  };
  const script = `
    local raw = redis.call('GET', KEYS[1])
    if not raw then return -1 end
    local key = cjson.decode(raw)
    if key.status == 'revoked' then return -2 end
    if key.usedAt then return -3 end
    local existing = redis.call('GET', KEYS[2])
    if existing then
      local current = cjson.decode(existing)
      if current.status == 'active' and (current.expiresAt == cjson.null or tonumber(current.expiresAt) > tonumber(ARGV[2])) and tonumber(current.credits or 0) > 0 then
        return -4
      end
    end
    key.status = 'used'
    key.usedAt = tonumber(ARGV[2])
    key.usedBy = ARGV[1]
    redis.call('SET', KEYS[1], cjson.encode(key))
    redis.call('SET', KEYS[2], ARGV[3])
    return 1
  `;
  const result = Number(await redisCommand("EVAL", script, "2", keyName, userName, cleanPhone, String(now), JSON.stringify(premiumUser)));
  if (result === -1) return { ok: false, status: 404, message: "Premium License ID not found" };
  if (result === -2) return { ok: false, status: 403, message: "This Premium License ID was revoked" };
  if (result === -3) return { ok: false, status: 409, message: "This Premium License ID has already been used" };
  if (result === -4) return { ok: false, status: 409, message: "This number already has active Premium" };
  if (result !== 1) throw new Error("Premium activation failed");
  return { ok: true, premium: premiumUser };
}

export async function getPremium(phoneValue) {
  const phone = normalizePhone(phoneValue);
  return getJSON(`saga:premium:user:${phone}`);
}

export async function reservePremiumCredit(phoneValue) {
  const key = `saga:premium:user:${normalizePhone(phoneValue)}`;
  const now = Date.now();
  const script = `
    local raw = redis.call('GET', KEYS[1])
    if not raw then return {-1, 0} end
    local user = cjson.decode(raw)
    if user.status ~= 'active' then return {-2, tonumber(user.credits or 0)} end
    if user.expiresAt and user.expiresAt ~= cjson.null and tonumber(user.expiresAt) > 0 and tonumber(user.expiresAt) <= tonumber(ARGV[1]) then
      user.status = 'expired'
      redis.call('SET', KEYS[1], cjson.encode(user))
      return {-3, tonumber(user.credits or 0)}
    end
    local credits = tonumber(user.credits or 0)
    if credits <= 0 then return {-4, 0} end
    credits = credits - 1
    user.credits = credits
    user.creditsUsed = tonumber(user.creditsUsed or 0) + 1
    user.lastUsedAt = tonumber(ARGV[1])
    redis.call('SET', KEYS[1], cjson.encode(user))
    return {1, credits}
  `;
  const result = await redisCommand("EVAL", script, "1", key, String(now));
  const code = Number(result?.[0]);
  const credits = Number(result?.[1] || 0);
  if (code === 1) return { ok: true, credits };
  if (code === -4) return { ok: false, status: 402, message: "Premium credits finished", credits: 0 };
  if (code === -3) return { ok: false, status: 403, message: "Premium has expired", credits };
  if (code === -2) return { ok: false, status: 403, message: "Premium is not active", credits };
  return { ok: false, status: 403, message: "Premium is not activated", credits: 0 };
}

export async function refundPremiumCredit(phoneValue) {
  const key = `saga:premium:user:${normalizePhone(phoneValue)}`;
  const script = `
    local raw = redis.call('GET', KEYS[1])
    if not raw then return 0 end
    local user = cjson.decode(raw)
    if user.status ~= 'active' then return 0 end
    user.credits = math.min(tonumber(user.totalCredits or 50), tonumber(user.credits or 0) + 1)
    user.creditsUsed = math.max(0, tonumber(user.creditsUsed or 1) - 1)
    redis.call('SET', KEYS[1], cjson.encode(user))
    return user.credits
  `;
  return redisCommand("EVAL", script, "1", key);
}

export async function createPremiumKey() {
  const rawKey = `SAGI-${randomBytes(4).toString("hex").toUpperCase()}-${randomBytes(4).toString("hex").toUpperCase()}`;
  const keyHash = hashKey(rawKey);
  const record = { keyHash, status: "available", credits: 50, createdAt: Date.now(), usedAt: null, usedBy: null };
  const saved = await setJSON(`saga:premium:key:${keyHash}`, record, { nx: true });
  if (saved !== "OK") throw new Error("Could not create unique Premium key");
  await addToIndex("saga:premium:keys:index", keyHash);
  return { key: rawKey, record };
}

export async function listPremiumKeys() {
  const hashes = await readIndex("saga:premium:keys:index");
  const records = await Promise.all((hashes || []).map(hash => getJSON(`saga:premium:key:${hash}`)));
  return Promise.all(records.filter(Boolean).map(async record => {
    const premium = record.usedBy ? await getPremium(record.usedBy) : null;
    return {
      ...record,
      remainingCredits: premium ? Number(premium.credits || 0) : null,
      premiumStatus: premium?.status || null,
      expiresAt: premium?.expiresAt ?? null
    };
  }));
}

export async function revokePremiumKey(keyHashValue) {
  const keyHash = String(keyHashValue || "").trim();
  if (!/^[a-f0-9]{64}$/.test(keyHash)) return false;
  const keyName = `saga:premium:key:${keyHash}`;
  const record = await getJSON(keyName);
  if (!record) return false;
  if (record.status === "used") return false;
  record.status = "revoked";
  record.revokedAt = Date.now();
  await setJSON(keyName, record);
  return true;
}

export function normalizePremiumPhone(value) { return normalizePhone(value); }

export async function revokePremiumUser(phoneValue) {
  const phone = normalizePhone(phoneValue);
  if (phone.length < 8 || phone.length > 15) return false;
  const key = `saga:premium:user:${phone}`;
  const record = await getJSON(key);
  if (!record) return false;
  record.status = "revoked";
  record.revokedAt = Date.now();
  await setJSON(key, record);
  return true;
}
