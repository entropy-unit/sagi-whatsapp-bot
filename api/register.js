import { getJSON, setJSON, addToIndex, deleteKey } from "../lib/redis.js";
import { randomBytes } from "node:crypto";
import { createLicenseRecord } from "../lib/license.js";
import { normalizePlan } from "../lib/license.js";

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
