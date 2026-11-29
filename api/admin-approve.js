globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];
export default function handler(req, res) {
  const { phone } = req.body;
  const u = globalThis.SAGA_USERS.find(x => x.phone === phone);
  if (u) u.status = "✅ Active - Approved";
  return res.json({ success: true });
}