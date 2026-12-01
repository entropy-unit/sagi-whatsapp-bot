
import { createHmac, timingSafeEqual } from "node:crypto";

const TOKEN_TTL_SECONDS = 60 * 60 * 12;

function secret() {
  const value = process.env.ADMIN_TOKEN_SECRET;
  if (!value || value.length < 32) throw new Error("ADMIN_TOKEN_SECRET must contain at least 32 characters");
  return value;
}
function sign(value) {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}
export function createAdminToken() {
  const expiresAt = String(Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS);
  return `${expiresAt}.${sign(expiresAt)}`;
}
export function isAdminRequest(req) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    const [expiresAt, signature, extra] = token.split(".");
    if (!expiresAt || !signature || extra !== undefined) return false;
    const expiry = Number(expiresAt);
    if (!Number.isSafeInteger(expiry) || expiry <= Math.floor(Date.now() / 1000)) return false;
    const expected = Buffer.from(sign(expiresAt));
    const received = Buffer.from(signature);
    return expected.length === received.length && timingSafeEqual(expected, received);
  } catch { return false; }
}
export function requireAdmin(req, res) {
  if (!isAdminRequest(req)) {
    res.status(401).json({ success: false, message: "Unauthorized" });
    return false;
  }
  return true;
}
