import { getJSON, setJSON, addToIndex } from "../lib/redis.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  try {
    const { name, phone, serial, plan } = req.body || {};
    if (!name || !phone || !serial || !plan) return res.status(400).json({ success: false, message: "Fill all fields" });
    const cleanPhone = String(phone).trim();
    const cleanSerial = String(serial).trim();
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone) || cleanSerial.length > 80) {
      return res.status(400).json({ success: false, message: "Invalid phone or serial" });
    }
    const user = { name: String(name).trim().slice(0, 100), phone: cleanPhone, serial: cleanSerial, plan: String(plan).slice(0, 60), status: "Pending - Payment Verification", date: new Date().toISOString() };
    const result = await setJSON(`saga:user:${cleanPhone}`, user, { nx: true });
    if (result !== "OK") return res.status(409).json({ success: false, message: "Account already exists!" });
    await addToIndex("saga:users:index", cleanPhone);
    return res.status(201).json({ success: true, user });
  } catch (error) {
    console.error("Registration error:", error.message);
    return res.status(500).json({ success: false, message: "Registration service temporarily unavailable" });
  }
}
