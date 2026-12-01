import { timingSafeEqual } from "node:crypto";
import { getJSON } from "../lib/redis.js";

function matchesSecret(input, expected) {
  if (typeof input !== "string" || typeof expected !== "string") return false;
  // Ignore accidental whitespace around a key pasted into Vercel or the form.
  const a = Buffer.from(input.trim());
  const b = Buffer.from(expected.trim());
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method === "POST") {
    const ownerKey = req.body?.ownerKey;
    const expectedKey = process.env.OWNER_LICENSE_KEY;
    if (!expectedKey || expectedKey.trim().length < 32) return res.status(503).json({ success: false, message: "Owner license key is not configured" });
    if (!matchesSecret(ownerKey, expectedKey)) return res.status(401).json({ success: false, message: "Invalid Owner Key" });
    return res.json({ success: true, owner: true, user: { name: "OWNER - SAGA SAGI", plan: "Lifetime", status: "Permanent" } });
  }
  if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
  try {
    const phone = String(req.query.phone || "").trim();
    const serial = String(req.query.serial || "").trim();
    if (!phone || !serial) return res.status(400).json({ success: false, message: "Phone and serial required" });
    const license = await getJSON(`saga:license:${phone}`);
    if (license && String(license.serial).toLowerCase() === serial.toLowerCase()) {
      if (license.expiresAt && Date.now() >= Number(license.expiresAt)) return res.status(403).json({ success: false, message: "License expired" });
      return res.json({ success: true, user: { name: license.name, plan: license.plan, status: "Active", expiresAt: license.expiresAt } });
    }
    return res.status(404).json({ success: false, message: "License not found or not active" });
  } catch (error) {
    console.error("Verification error:", error.message);
    return res.status(500).json({ success: false, message: "Verification service temporarily unavailable" });
  }
}
