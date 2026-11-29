globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];
export default function handler(req, res) {
  const { phone } = req.body;
  globalThis.SAGA_USERS = globalThis.SAGA_USERS.filter(x => x.phone !== phone);
  return res.json({ success: true });
}