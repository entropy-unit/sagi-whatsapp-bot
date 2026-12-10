const PLAN_PRICES = {
  "1 month": 199, "3 months": 499, "6 months": 899,
  "1 year": 1499, "2 years": 2199, "3 years": 2699, "lifetime": 3000
};

export default function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
  const upi = process.env.MY_UPI;
  const rawPlan = String(req.query.plan || "").trim().slice(0, 100);
  const amount = Number(req.query.amount);
  const hasPremiumAddon = /\s\+\s*premium command pack$/i.test(rawPlan);
  const basePlan = rawPlan.replace(/\s\+\s*premium command pack$/i, "").trim().toLowerCase();
  const baseAmount = PLAN_PRICES[basePlan];
  const expectedAmount = baseAmount == null ? (basePlan === "premium command pack" ? 50 : null) : baseAmount + (hasPremiumAddon ? 50 : 0);
  if (!upi) return res.status(503).json({ success: false, message: "UPI not configured" });
  if (!Number.isSafeInteger(amount) || expectedAmount == null || amount !== expectedAmount) {
    return res.status(400).json({ success: false, message: "Invalid plan or payment amount" });
  }
  const link = "upi://pay?pa=" + encodeURIComponent(upi) +
    "&pn=" + encodeURIComponent("SAGA SAGI AI") + "&am=" + amount +
    "&cu=INR&tn=" + encodeURIComponent("SAGA SAGI AI " + rawPlan);
  const masked = upi.length > 9 ? upi.slice(0, 3) + "••••••" + upi.slice(-6) : "••••••";
  return res.json({ success: true, upiLink: link, upiName: "SAGA SAGI AI", maskedUpi: masked });
}
