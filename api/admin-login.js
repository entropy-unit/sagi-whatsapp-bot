import { createAdminToken } from "../lib/auth.js";

export default function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false });
  const { password } = req.body || {};
  const realPass = process.env.ADMIN_PASS;
  if (!realPass || !process.env.ADMIN_TOKEN_SECRET || process.env.ADMIN_TOKEN_SECRET.length < 32) {
    return res.status(503).json({ success: false, message: "Admin authentication is not configured" });
  }
  if (typeof password !== "string" || password !== realPass) return res.status(401).json({ success: false, message: "Wrong Password" });
  try { return res.json({ success: true, token: createAdminToken() }); }
  catch (error) {
    console.error("Admin login error:", error.message);
    return res.status(503).json({ success: false, message: "Admin authentication is not configured" });
  }
}
