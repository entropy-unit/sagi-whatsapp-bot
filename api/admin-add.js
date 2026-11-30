import { getJSON, setJSON, addToIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  if (!requireAdmin(req, res)) return;
  try {
    const { name, phone, serial, plan } = req.body || {};
    const cleanPhone = String(phone || "").trim();
    const cleanSerial = String(serial || "").trim();
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone) || !cleanSerial) return res.status(400).json({ success: false, message: "Valid phone & serial required" });
    if (await getJSON(`saga:license:${cleanPhone}`)) return res.status(409).json({ success: false, message: "License already exists!" });
    const selectedPlan = String(plan || "Lifetime");
    const monthly = selectedPlan === "1 Month";
    const expiresAt = monthly ? Date.now() + 30 * 24 * 60 * 60 * 1000 : null;
    const license = { name: String(name || "Customer").trim().slice(0, 100), phone: cleanPhone, serial: cleanSerial, plan: selectedPlan, status: "✅ Active", expiry: monthly ? "30 Days" : "Lifetime", expiresAt, date: new Date().toISOString() };
    const saved = await setJSON(`saga:license:${cleanPhone}`, license, { nx: true });
    if (saved !== "OK") return res.status(409).json({ success: false, message: "License already exists!" });
    await addToIndex("saga:licenses:index", cleanPhone);
    const user = await getJSON(`saga:user:${cleanPhone}`);
    if (user) await setJSON(`saga:user:${cleanPhone}`, { ...user, status: "✅ Active - Approved" });
    return res.status(201).json({ success: true, license });
  } catch (error) {
    console.error("Add license error:", error.message);
    return res.status(500).json({ success: false, message: "Could not add license" });
  }
}
