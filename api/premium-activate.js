import { activatePremium, verifyMainLicense } from "../lib/premium.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  try {
    const phone = String(req.body?.phone || "");
    const serial = String(req.body?.serial || "");
    const premiumKey = String(req.body?.key || "");
    const main = await verifyMainLicense(phone, serial);
    if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
    if (main.owner) return res.status(403).json({ success: false, message: "Owner account does not need a Premium key" });
    const activated = await activatePremium({ phone: main.phone, premiumKey, mainExpiresAt: main.expiresAt });
    if (!activated.ok) return res.status(activated.status).json({ success: false, message: activated.message });
    return res.json({ success: true, credits: activated.premium.credits, expiresAt: activated.premium.expiresAt });
  } catch (error) {
    console.error("Premium activation error:", error.message);
    return res.status(500).json({ success: false, message: "Premium activation service unavailable" });
  }
}
