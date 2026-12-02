export default function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false });
  const upi = process.env.MY_UPI;
  const plan = String(req.query.plan || "").slice(0, 60);
  const amount = Number(req.query.amount);
  const allowedAmounts = [50, 199, 499, 999];
  if (!upi) return res.status(503).json({ success: false, message: "UPI not configured" });
  if (!Number.isFinite(amount) || !allowedAmounts.includes(amount)) return res.status(400).json({ success: false, message: "Invalid payment amount" });
  const link = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent("SAGA SAGI AI")}&am=${amount}&cu=INR&tn=${encodeURIComponent("SAGA SAGI AI " + plan)}`;
  const masked = upi.length > 9 ? upi.slice(0, 3) + "••••••" + upi.slice(-6) : "••••••";
  return res.json({ success: true, upiLink: link, upiName: "SAGA SAGI AI", maskedUpi: masked });
}
