// Admin sudhu dekhte parbe - License List
// Ekhane OWNER license + Admin er banano license sob thakbe

// OWNER License - Eita sob somoy thakbe
const OWNER_LICENSES = [
  { name: "OWNER - SAGA SAGI", phone: "917903598736", serial: "R9ZL406XJPW", plan: "Lifetime", status: "Active" }
];

// Global storage - Register + Admin Add sob ekhane
globalThis.SAGA_USERS = globalThis.SAGA_USERS || [];
globalThis.SAGA_LICENSES = globalThis.SAGA_LICENSES || [];

export default function handler(req, res) {
  // Token check - Token na thakle data debe na
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }

  // Sob license ek sathe
  const allLicenses = [
    ...OWNER_LICENSES,
    ...globalThis.SAGA_LICENSES,
    // Approved users der keo license hisabe dekhao
    ...globalThis.SAGA_USERS.filter(u => u.status && u.status.includes("Active"))
  ];

  return res.json({ success: true, licenses: allLicenses });
}