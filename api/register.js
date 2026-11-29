// User register korle server e save hobe, Admin delete na kora porjonto thakbe
globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];

export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false });

  const { name, phone, serial, plan } = req.body;
  if (!name || !phone || !serial) return res.json({ success: false, message: "Fill all fields" });

  const exists = globalThis.SAGA_USERS.find(u => u.phone === phone);
  if (exists) return res.json({ success: false, message: "Account already exists!" });

  const user = {
    name, phone, serial, plan,
    status: "Pending - Payment Verification",
    date: new Date().toLocaleString()
  };

  globalThis.SAGA_USERS.push(user);
  return res.json({ success: true, user });
}