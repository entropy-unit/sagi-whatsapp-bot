import { randomBytes } from "node:crypto";
import { getJSON, setJSON, addToIndex, deleteKey } from "../lib/redis.js";
import { createLicenseRecord } from "../lib/license.js";

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  let phone = "";
  let trialKey = "";
  let reserved = false;
  let licenseCreated = false;
  let licenseKey = "";
  try {
    const name = String(req.body?.name || "").trim().slice(0, 100);
    phone = normalizePhone(req.body?.phone);
    if (!name || !/^[0-9]{8,15}$/.test(phone)) {
      return res.status(400).json({ success: false, message: "Enter a valid name and WhatsApp number including country code." });
    }

    const existing = await getJSON(`saga:license:${phone}`) || await getJSON(`saga:license:+${phone}`);
    if (existing) {
      return res.status(409).json({ success: false, message: "A license already exists for this WhatsApp number. The free trial is for new users only." });
    }

    trialKey = `saga:trial:used:${phone}`;
    const reservation = await setJSON(trialKey, { phone, name, reservedAt: new Date().toISOString() }, { nx: true });
    if (reservation !== "OK") {
      return res.status(409).json({ success: false, message: "This WhatsApp number has already used its 7-day free trial." });
    }
    reserved = true;

    const serial = "SAGI-TRIAL-" + randomBytes(12).toString("hex").toUpperCase();
    const { license } = createLicenseRecord({ name, phone, serial, plan: "7 Days Trial" });
    licenseKey = `saga:license:${phone}`;
    await setJSON(licenseKey, license);
    licenseCreated = true;
    await addToIndex("saga:users:index", phone);

    return res.status(201).json({
      success: true,
      message: "Your 7-day free trial is now active.",
      trial: {
        name: license.name,
        phone,
        plan: license.plan,
        serial,
        expiresAt: license.expiresAt
      }
    });
  } catch (error) {
    if (licenseCreated && licenseKey) {
      try { await deleteKey(licenseKey); } catch {}
    }
    if (reserved && trialKey) {
      try { await deleteKey(trialKey); } catch {}
    }
    console.error("Free trial activation error:", error.message);
    return res.status(500).json({ success: false, message: "Free trial service is temporarily unavailable. Please try again later." });
  }
}
