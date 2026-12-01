import { getJSON, readIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false });
  if (!requireAdmin(req, res)) return;
  try {
    const phones = await readIndex("saga:users:index");
    const users = (await Promise.all((phones || []).map(phone => getJSON(`saga:user:${phone}`)))).filter(Boolean);
    return res.json({ success: true, users });
  } catch (error) {
    console.error("Admin users error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load users" });
  }
}
