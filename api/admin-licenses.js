import { getJSON, readIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false });
  if (!requireAdmin(req, res)) return;
  try {
    const licensePhones = await readIndex("saga:licenses:index");
    const userPhones = await readIndex("saga:users:index");
    const licenses = (await Promise.all((licensePhones || []).map(phone => getJSON(`saga:license:${phone}`)))).filter(Boolean);
    const users = (await Promise.all((userPhones || []).map(phone => getJSON(`saga:user:${phone}`)))).filter(user => user && String(user.status || "").includes("Active"));
    const ownerPhone = process.env.OWNER_PHONE;
    if (ownerPhone) licenses.unshift({ name: "OWNER - SAGA SAGI", phone: ownerPhone, plan: "Lifetime", status: "Active" });
    const byPhone = new Map(licenses.map(item => [item.phone, item]));
    for (const user of users) if (!byPhone.has(user.phone)) byPhone.set(user.phone, user);
    return res.json({ success: true, licenses: Array.from(byPhone.values()) });
  } catch (error) {
    console.error("Admin licenses error:", error.message);
    return res.status(500).json({ success: false, message: "Could not load licenses" });
  }
}
