import { getJSON } from "../lib/redis.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false });
  try {
    const phone = String(req.query.phone || "").trim();
    const serial = String(req.query.serial || "").trim();
    if (!phone || !serial) return res.status(400).json({ success: false });
    const ownerPhone = process.env.OWNER_PHONE;
    const ownerSerial = process.env.OWNER_SERIAL;
    if (ownerPhone && ownerSerial && phone === ownerPhone && serial.toLowerCase() === ownerSerial.toLowerCase()) {
      return res.json({ success: true, user: { name: "OWNER - SAGA SAGI", phone, plan: "Lifetime", status: "Active" } });
    }
    const license = await getJSON(`saga:license:${phone}`);
    if (license && String(license.serial).toLowerCase() === serial.toLowerCase()) {
      if (license.expiresAt && Date.now() > license.expiresAt) return res.json({ success: false, message: "License expired" });
      return res.json({ success: true, user: license });
    }
    const user = await getJSON(`saga:user:${phone}`);
    if (user && String(user.serial).toLowerCase() === serial.toLowerCase() && String(user.status || "").includes("Active")) {
      return res.json({ success: true, user });
    }
    return res.json({ success: false });
  } catch (error) {
    console.error("Verification error:", error.message);
    return res.status(500).json({ success: false, message: "Verification service temporarily unavailable" });
  }
}
