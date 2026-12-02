import { requireAdmin } from "../lib/auth.js";
import { createPremiumKey, listPremiumKeys, revokePremiumKey } from "../lib/premium.js";

export default async function handler(req, res) {
  if (!requireAdmin(req, res)) return;
  try {
    if (req.method === "GET") {
      const keys = await listPremiumKeys();
      return res.json({ success: true, keys });
    }
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    const action = String(req.body?.action || "create");
    if (action === "create") {
      const created = await createPremiumKey();
      return res.status(201).json({
        success: true,
        key: created.key,
        credits: 50,
        message: "One-time Premium License ID created. Copy it now; it will not be shown again."
      });
    }
    if (action === "revoke") {
      const revoked = await revokePremiumKey(req.body?.keyHash);
      if (!revoked) return res.status(404).json({ success: false, message: "Key not found, already used, or cannot be revoked" });
      return res.json({ success: true });
    }
    return res.status(400).json({ success: false, message: "Invalid action" });
  } catch (error) {
    console.error("Admin premium error:", error.message);
    return res.status(500).json({ success: false, message: "Premium key service unavailable" });
  }
}
