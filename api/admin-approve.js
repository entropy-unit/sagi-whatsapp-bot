import { getJSON, setJSON, addToIndex } from "../lib/redis.js";
import { requireAdmin } from "../lib/auth.js";
import { createLicenseRecord } from "../lib/license.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  if (!requireAdmin(req, res)) return;
  try {
    const phone = String((req.body || {}).phone || "").trim();
    if (!/^\+?[0-9]{8,15}$/.test(phone)) return res.status(400).json({ success: false, message: "Valid phone required" });
    const user = await getJSON(`saga:user:${phone}`);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    let license = await getJSON(`saga:license:${phone}`);
    let licenseFile = license?.licenseFile || null;
    if (!license) {
      const created = createLicenseRecord({ name: user.name, phone, serial: user.serial, plan: user.plan });
      const saved = await setJSON(`saga:license:${phone}`, created.license, { nx: true });
      license = saved === "OK" ? created.license : await getJSON(`saga:license:${phone}`);
      licenseFile = license?.licenseFile || created.licenseFile;
      await addToIndex("saga:licenses:index", phone);
    }
    await setJSON(`saga:user:${phone}`, { ...user, status: "✅ Active - Approved" });
    return res.json({ success: true, license, licenseFile });
  } catch (error) {
    console.error("Approve error:", error.message);
    return res.status(500).json({ success: false, message: error.message === "LICENSE_SIGNING_SECRET must contain at least 32 characters" ? error.message : "Could not approve user" });
  }
}
