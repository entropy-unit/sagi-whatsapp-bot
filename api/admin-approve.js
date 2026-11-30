import { getJSON, setJSON } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false });
  if (!requireAdmin(req, res)) return;
  try {
    const phone = String((req.body || {}).phone || "").trim();
    const user = await getJSON(`saga:user:${phone}`);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });
    await setJSON(`saga:user:${phone}`, { ...user, status: "✅ Active - Approved" });
    return res.json({ success: true });
  } catch (error) {
    console.error("Approve error:", error.message);
    return res.status(500).json({ success: false, message: "Could not approve user" });
  }
}
