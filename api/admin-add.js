// Admin notun License banabe - Server e save hobe
// Admin delete na kora porjonto thakbe

globalThis.SAGA_LICENSES = globalThis.SAGA_LICENSES || [];
globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];

export default function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  // Token check
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  const { name, phone, serial, plan } = req.body;
  if (!phone || !serial) {
    return res.json({ success: false, message: "Phone & Serial required" });
  }

  // Already ache kina check
  const exists = globalThis.SAGA_LICENSES.find(l => l.phone === phone);
  if (exists) {
    return res.json({ success: false, message: "License already exists!" });
  }

  const newLicense = {
    name: name || "Customer",
    phone,
    serial,
    plan: plan || "Lifetime - ₹499",
    status: "✅ Active",
    expiry: plan === "1 Month" ? "30 Days" : "Lifetime",
    date: new Date().toLocaleString()
  };

  globalThis.SAGA_LICENSES.push(newLicense);

  // User list eo Active kore dao jodi oi phone e user thake
  const user = globalThis.SAGA_USERS.find(u => u.phone === phone);
  if (user) user.status = "✅ Active - Approved";

  return res.json({ success: true, license: newLicense });
}