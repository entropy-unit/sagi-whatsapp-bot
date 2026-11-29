// UPI ekhane lekha nei, Env theke asche
export default function handler(req, res) {
  const { plan, amount } = req.query;
  const upi = process.env.MY_UPI; // <-- Vercel Env theke asbe
  const name = "SAGA SAGI AI";

  if (!upi) {
    return res.status(500).json({ success: false, message: "UPI not configured" });
  }

  const link = `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(name)}&am=${amount}&cu=INR&tn=${encodeURIComponent("SAGA SAGI AI " + plan)}`;

  // Frontend ke sudhu masked UPI debo, full UPI lukiye rakhbo
  const masked = upi.slice(0, 3) + "••••••" + upi.slice(-6);

  return res.json({
    success: true,
    upiLink: link,
    upiName: name,
    maskedUpi: masked,
    upi: upi // Copy button er jonno - pore chaile eita soriye dite parbi
  });
}