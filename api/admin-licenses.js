import { getJSON, readIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
  if (!requireAdmin(req, res)) return;
  try {
    const phones = await readIndex("saga:licenses:index");
    const stored = await Promise.all((phones || []).map(phone => getJSON(`saga:license:${phone}`)));
    const licenses = stored.filter(Boolean).map(item => ({
      name: item.name || "Customer",
      phone: item.phone,
      serial: item.serial,
      plan: item.plan,
      status: item.expiresAt && Date.now() > item.expiresAt ? "Expired" : "Active",
      expiry: item.expiry,
      expiresAt: item.expiresAt,
      licenseFile: item.licenseFile || null
    }));
    licenses.unshift({ owner: true, name: "OWNER - SAGA SAGI", phone: "Hidden", serial: "Hidden", plan: "Lifetime", status: "Permanent", expiry: "Never" });
    return res.json({ success: true, licenses });
  } catch (error) {
    console.error("Admin licenses error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load licenses" });
  }
}
