import {
  createHash,
  randomUUID,
  sign as cryptoSign,
  timingSafeEqual
} from "node:crypto";
import { getJSON } from "../lib/redis.js";

const TOKEN_TTL_SECONDS = 5 * 60;
const ISSUER = "https://sagi-whatsapp-bot.vercel.app";
const AUDIENCE = "saga-sagi-whatsapp-launcher";

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function safeEqual(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left.trim().toLowerCase());
  const b = Buffer.from(right.trim().toLowerCase());
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

function sha256(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function encode(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function getPrivateKey() {
  const configured = process.env.LAUNCHER_ED25519_PRIVATE_KEY;
  if (!configured) return null;
  return configured.replace(/\\n/g, "\n");
}

function createSignedToken(claims, privateKeyPem) {
  const header = encode({ alg: "EdDSA", typ: "JWT" });
  const payload = encode(claims);
  const signingInput = `${header}.${payload}`;
  const signature = cryptoSign(
    null,
    Buffer.from(signingInput),
    privateKeyPem
  ).toString("base64url");
  return `${signingInput}.${signature}`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    const phone = normalizePhone(req.body?.phone);
    const serial = String(req.body?.serial || "").trim();
    const deviceId = String(req.body?.deviceId || "").trim();

    if (!phone || phone.length < 8 || phone.length > 15 ||
        serial.length < 4 || serial.length > 80 ||
        !/^[A-Za-z0-9._:-]{16,128}$/.test(deviceId)) {
      return res.status(400).json({
        success: false,
        message: "Valid phone, serial and device ID are required"
      });
    }

    const privateKeyPem = getPrivateKey();
    if (!privateKeyPem) {
      return res.status(503).json({
        success: false,
        message: "Launcher authorization is not configured"
      });
    }

    let license = null;
    let isOwner = false;

    const ownerPhone = normalizePhone(process.env.OWNER_PHONE);
    const ownerSerial = String(process.env.OWNER_SERIAL || "");
    if (ownerPhone && ownerSerial &&
        safeEqual(phone, ownerPhone) &&
        safeEqual(serial, ownerSerial)) {
      isOwner = true;
      license = {
        licenseId: "owner-lifetime",
        name: "OWNER - SAGA SAGI",
        plan: "Lifetime",
        status: "active",
        expiresAt: null
      };
    } else {
      license = await getJSON(`saga:license:${phone}`);
      if (!license) license = await getJSON(`saga:license:+${phone}`);

      if (!license || !safeEqual(String(license.serial || ""), serial)) {
        return res.status(403).json({
          success: false,
          message: "License not found, not approved, or serial is incorrect"
        });
      }

      if (String(license.status || "").toLowerCase() !== "active") {
        return res.status(403).json({
          success: false,
          message: "License is not active"
        });
      }

      if (license.expiresAt && Date.now() >= Number(license.expiresAt)) {
        return res.status(403).json({
          success: false,
          message: "License expired"
        });
      }
    }

    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + TOKEN_TTL_SECONDS;
    const token = createSignedToken({
      iss: ISSUER,
      aud: AUDIENCE,
      sub: sha256(phone),
      did: sha256(deviceId),
      lid: String(license.licenseId || "active-license"),
      plan: String(license.plan || "Standard"),
      owner: isOwner,
      iat: now,
      exp: expiresAt,
      jti: randomUUID()
    }, privateKeyPem);

    res.setHeader("Cache-Control", "no-store, private");
    res.setHeader("Pragma", "no-cache");
    return res.status(200).json({
      success: true,
      token,
      tokenType: "EdDSA-JWT",
      expiresAt: new Date(expiresAt * 1000).toISOString(),
      expiresIn: TOKEN_TTL_SECONDS,
      user: {
        name: String(license.name || "SAGA-SAGI User"),
        plan: String(license.plan || "Standard"),
        owner: isOwner
      }
    });
  } catch (error) {
    console.error("Launcher authorization error:", error.message);
    return res.status(503).json({
      success: false,
      message: "Authorization service temporarily unavailable"
    });
  }
}
