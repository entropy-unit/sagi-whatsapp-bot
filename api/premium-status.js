import { getPremium, verifyMainLicense } from "../lib/premium.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
  try {
    const phone = String(req.query.phone || "");
    const serial = String(req.query.serial || "");
    const main = await verifyMainLicense(phone, serial);
    if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
    if (main.owner) return res.json({ success: true, owner: true, active: true, unlimited: true });
    const premium = await getPremium(main.phone);
    const active = Boolean(premium && premium.status === "active" &&
      (!premium.expiresAt || Date.now() < Number(premium.expiresAt)) &&
      Number(premium.credits) > 0);
    return res.json({
      success: true,
      active,
      premiumExists: Boolean(premium),
      credits: Number(premium?.credits || 0),
      expiresAt: premium?.expiresAt ?? null,
      status: premium?.status || "not-activated"
    });
  } catch (error) {
    console.error("Premium status error:", error.message);
    return res.status(500).json({ success: false, message: "Premium status service unavailable" });
  }
}
