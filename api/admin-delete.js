import { deleteKey, removeFromIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  if (!requireAdmin(req, res)) return;
  try {
    const { phone, type } = req.body || {};
    const cleanPhone = String(phone || "").trim();
    if (!/^\+?[0-9]{8,15}$/.test(cleanPhone)) return res.status(400).json({ success: false, message: "Valid phone required" });
    if (type === "license") {
      await deleteKey(`saga:license:${cleanPhone}`);
      await removeFromIndex("saga:licenses:index", cleanPhone);
    } else if (type === "user") {
      await deleteKey(`saga:user:${cleanPhone}`);
      await removeFromIndex("saga:users:index", cleanPhone);
    } else {
      return res.status(400).json({ success: false, message: "Invalid delete type" });
    }
    return res.json({ success: true });
  } catch (error) {
    console.error("Delete error:", error.message);
    return res.status(500).json({ success: false, message: "Could not delete record" });
  }
}
