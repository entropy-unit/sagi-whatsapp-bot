import { getJSON, setJSON, addToIndex, deleteKey } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";
import { createLicenseRecord } from "../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  if (!requireAdmin(req, res)) return;
  try {
    const { name, phone, serial, plan } = req.body || {};
    const cleanPhone = String(phone || "").trim();
    const cleanSerial = String(serial || "").trim();
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone) || cleanSerial.length < 4 || cleanSerial.length > 80) {
      return res.status(400).json({ success: false, message: "Valid phone & serial required" });
    }
    if (await getJSON(`saga:license:${cleanPhone}`)) return res.status(409).json({ success: false, message: "License already exists!" });
    const created = createLicenseRecord({ name, phone: cleanPhone, serial: cleanSerial, plan: plan || "Lifetime" });
    const saved = await setJSON(`saga:license:${cleanPhone}`, created.license, { nx: true });
    if (saved !== "OK") return res.status(409).json({ success: false, message: "License already exists!" });
    try {
      await addToIndex("saga:licenses:index", cleanPhone);
    } catch (indexError) {
      await deleteKey(`saga:license:${cleanPhone}`);
      throw indexError;
    }
    const user = await getJSON(`saga:user:${cleanPhone}`);
    if (user) await setJSON(`saga:user:${cleanPhone}`, { ...user, status: "✅ Active - Approved" });
    return res.status(201).json({ success: true, license: created.license, licenseFile: created.licenseFile });
  } catch (error) {
    console.error("Add license error:", error.message);
    return res.status(500).json({ success: false, message: error.message === "LICENSE_SIGNING_SECRET must contain at least 32 characters" ? error.message : "Could not add license" });
  }
}
