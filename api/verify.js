// Verify - Admin + Register sob license check korbe
const OWNER_LICENSES = [
  { phone: "917903598736", serial: "R9ZL406XJPW", name: "OWNER - SAGA SAGI", plan: "Lifetime", status: "Active" }
];

globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];
globalThis.SAGA_LICENSES = globalThis.SAGA_LICENSES || [];

export default function handler(req, res) {
  const { phone, serial } = req.query;
  if (!phone || !serial) return res.json({ success: false });

  const all = [...OWNER_LICENSES, ...globalThis.SAGA_LICENSES, ...globalThis.SAGA_USERS];
  const found = all.find(l => l.phone === phone && String(l.serial).toLowerCase() === String(serial).toLowerCase());

  if (found) return res.json({ success: true, user: found });
  return res.json({ success: false });
}