// Password ekhane lekha nei, Env theke asche
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ success: false });

  const { password } = req.body;
  const realPass = process.env.ADMIN_PASS; // <-- Vercel Env
  const tokenSecret = process.env.ADMIN_TOKEN || "saga-secret-123";

  if (!realPass) return res.status(500).json({ success: false, message: "Admin not configured" });

  if (password === realPass) {
    // Token banacchi - eita diyei admin panel khulbe
    const token = Buffer.from(tokenSecret + ":" + Date.now()).toString('base64');
    return res.json({ success: true, token });
  }

  return res.json({ success: false, message: "Wrong Password" });
}