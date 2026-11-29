// Admin sudhu dekhte parbe
globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];

export default function handler(req, res) {
  const token = req.headers.authorization;
  if (!token) return res.status(401).json({ success: false });
  return res.json({ success: true, users: globalThis.SAGA_USERS });
}