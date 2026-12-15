import { createHmac, randomUUID } from "node:crypto";

const DAY = 24 * 60 * 60 * 1000;
const PLAN_CATALOG = {
  "7 days trial": { name: "7 Days Trial", days: 7, expiry: "7 Days" },
  "1 month": { name: "1 Month", days: 30, expiry: "30 Days" },
  "3 months": { name: "3 Months", days: 90, expiry: "90 Days" },
  "6 months": { name: "6 Months", days: 180, expiry: "180 Days" },
  "1 year": { name: "1 Year", days: 365, expiry: "365 Days" },
  "2 years": { name: "2 Years", days: 730, expiry: "730 Days" },
  "3 years": { name: "3 Years", days: 1095, expiry: "1095 Days" },
  "lifetime": { name: "Lifetime", days: null, expiry: "Lifetime" },
  "reseller": { name: "Reseller", days: null, expiry: "Lifetime" }
};

export function normalizePlan(value) {
  const key = String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
  const selected = PLAN_CATALOG[key];
  if (!selected) throw new Error("Unsupported license plan");
  return { ...selected };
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
