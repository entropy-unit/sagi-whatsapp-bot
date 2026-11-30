import { createHmac, randomUUID } from "node:crypto";

const DAY = 24 * 60 * 60 * 1000;

export function normalizePlan(value) {
  const plan = String(value || "").trim().toLowerCase();
  if (plan.includes("month")) return { name: "1 Month", days: 30, expiry: "30 Days" };
  if (plan.includes("year")) return { name: "1 Year", days: 365, expiry: "365 Days" };
  if (plan.includes("reseller")) return { name: "Reseller", days: null, expiry: "Lifetime" };
  if (plan.includes("lifetime")) return { name: "Lifetime", days: null, expiry: "Lifetime" };
  throw new Error("Unsupported license plan");
}

export function createLicenseRecord({ name, phone, serial, plan }) {
  const selected = normalizePlan(plan);
  const issuedAt = new Date().toISOString();
  const expiresAt = selected.days ? Date.now() + selected.days * DAY : null;
  const payload = {
    version: 1,
    licenseId: randomUUID(),
    name: String(name || "Customer").trim().slice(0, 100),
    phone: String(phone),
    plan: selected.name,
    issuedAt,
    expiresAt,
    status: "active"
  };
  const secret = process.env.LICENSE_SIGNING_SECRET;
  if (!secret || secret.length < 32) throw new Error("LICENSE_SIGNING_SECRET must contain at least 32 characters");
  const canonical = JSON.stringify(payload);
  const signature = createHmac("sha256", secret).update(canonical).digest("hex");
  const licenseFile = { ...payload, signature };
  return {
    license: {
      ...payload,
      serial: String(serial),
      expiry: selected.expiry,
      date: issuedAt,
      licenseFile
    },
    licenseFile
  };
}
