import { getJSON, setJSON, addToIndex, deleteKey } from "../lib/redis.js";
import { randomBytes } from "node:crypto";
import { createLicenseRecord } from "../lib/license.js";
import { normalizePlan } from "../lib/license.js";

async function activateTrial(req, res) {
  let phone = "", trialKey = "", licenseKey = "", reserved = false, licenseCreated = false;
  try {
    const name = String(req.body?.name || "").trim().slice(0, 100);
    phone = String(req.body?.phone || "").replace(/\\D/g, "");
    if (!name || !/^[0-9]{8,15}$/.test(phone)) return res.status(400).json({ success: false, message: "Enter a valid name and WhatsApp number including country code." });
    const existing = await getJSON(`saga:license:${phone}`) || await getJSON(`saga:license:+${phone}`);
    if (existing) return res.status(409).json({ success: false, message: "A license already exists for this WhatsApp number. The free trial is for new users only." });
    trialKey = `saga:trial:used:${phone}`;
    const reservation = await setJSON(trialKey, { phone, name, reservedAt: new Date().toISOString() }, { nx: true });
    if (reservation !== "OK") return res.status(409).json({ success: false, message: "This WhatsApp number has already used its 7-day free trial." });
    reserved = true;
    const serial = "SAGI-TRIAL-" + randomBytes(12).toString("hex").toUpperCase();
    const { license } = createLicenseRecord({ name, phone, serial, plan: "7 Days Trial" });
    licenseKey = `saga:license:${phone}`;
    await setJSON(licenseKey, license); licenseCreated = true;
    await addToIndex("saga:users:index", phone);
    return res.status(201).json({ success: true, message: "Your 7-day free trial is now active.", trial: { name: license.name, phone, plan: license.plan, serial, expiresAt: license.expiresAt } });
  } catch (error) {
    if (licenseCreated && licenseKey) { try { await deleteKey(licenseKey); } catch {} }
    if (reserved && trialKey) { try { await deleteKey(trialKey); } catch {} }
    console.error("Free trial activation error:", error.message);
    return res.status(500).json({ success: false, message: "Free trial service is temporarily unavailable. Please try again later." });
  }
}

export default async function handler(req, res) {\n  if (req.method === "POST" && req.body?.action === "free-trial") return activateTrial(req, res);
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  try {
    const { name, phone, serial, plan, premiumAddon = false } = req.body || {};
    if (!name || !phone || !serial || !plan) return res.status(400).json({ success: false, message: "Fill all fields" });
    const cleanPhone = String(phone).trim();
    const cleanSerial = String(serial).trim();
    const cleanName = String(name).trim().slice(0, 100);
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone) || cleanSerial.length < 4 || cleanSerial.length > 80 || !cleanName) {
      return res.status(400).json({ success: false, message: "Invalid name, phone or serial" });
    }
    let selectedPlan;
    try { selectedPlan = normalizePlan(plan).name; }
    catch { return res.status(400).json({ success: false, message: "Invalid plan" }); }
    if (typeof premiumAddon !== "boolean") return res.status(400).json({ success: false, message: "Invalid Premium add-on selection" });
    const user = {
      name: cleanName, phone: cleanPhone, serial: cleanSerial, plan: selectedPlan,
      premiumAddonRequested: premiumAddon, premiumAddonAmount: premiumAddon ? 50 : 0,
      status: "Pending - Payment Verification", date: new Date().toISOString()
    };
    const userKey = "saga:user:" + cleanPhone;
    const saved = await setJSON(userKey, user, { nx: true });
    if (saved !== "OK") return res.status(409).json({ success: false, message: "Account already exists!" });
    try { await addToIndex("saga:users:index", cleanPhone); }
    catch (indexError) { await deleteKey(userKey); throw indexError; }
    return res.status(201).json({
      success: true, message: "Registration saved",
      user: { name: user.name, phone: user.phone, plan: user.plan, premiumAddonRequested: user.premiumAddonRequested, status: user.status }
    });
  } catch (error) {
    console.error("Registration error:", error.message);
    return res.status(500).json({ success: false, message: "Registration service temporarily unavailable" });
  }
}
