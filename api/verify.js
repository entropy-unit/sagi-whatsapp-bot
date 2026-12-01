import { timingSafeEqual } from "node:crypto";
import { getJSON } from "../lib/redis.js";

function secureMatch(input, expected, normalize = value => value.trim()) {
  if (typeof input !== "string" || typeof expected !== "string") return false;
  const a = Buffer.from(normalize(input));
  const b = Buffer.from(normalize(expected));
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

function ownerResponse(res) {
  return res.json({
    success: true,
    owner: true,
    user: {
      name: "OWNER - SAGA SAGI",
      plan: "Lifetime",
      status: "Permanent"
    }
  });
}

async function verifyCustomer(phone, serial, res) {
  if (!phone || !serial) {
    return res.status(400).json({ success: false, message: "Phone and serial required" });
  }

  const license = await getJSON(`saga:license:${phone}`);
  if (
    license &&
    secureMatch(serial, String(license.serial || ""), value => value.toLowerCase())
  ) {
    if (license.expiresAt && Date.now() >= Number(license.expiresAt)) {
      return res.status(403).json({ success: false, message: "License expired" });
    }

    return res.json({
      success: true,
      user: {
        name: license.name,
        plan: license.plan,
        status: "Active",
        expiresAt: license.expiresAt
      }
    });
  }

  return res.status(404).json({
    success: false,
    message: "License not found or not active"
  });
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ success: false, message: "Method not allowed" });
  }

  try {
    if (req.method === "POST") {
      const { ownerKey, phone, serial } = req.body || {};

      // Preserve the existing ownerKey API used by any existing client.
      if (ownerKey !== undefined) {
        const expectedKey = process.env.OWNER_LICENSE_KEY;
        if (!expectedKey || expectedKey.trim().length < 32) {
          return res.status(503).json({
            success: false,
            message: "Owner license key is not configured"
          });
        }
        if (!secureMatch(ownerKey, expectedKey)) {
          return res.status(401).json({ success: false, message: "Invalid Owner Key" });
        }
        return ownerResponse(res);
      }

      const cleanPhone = String(phone || "").replace(/\\D/g, "");
      const cleanSerial = String(serial || "").trim().toUpperCase();

      if (!cleanPhone || !cleanSerial) {
        return res.status(400).json({ success: false, message: "Phone and serial required" });
      }

      // Owner credentials are checked only on the server; no local owner bypass.
      const ownerPhone = process.env.OWNER_PHONE || "";
      const ownerSerial = process.env.OWNER_SERIAL || "";
      if (
        secureMatch(cleanPhone, ownerPhone, value => value.replace(/\\D/g, "")) &&
        secureMatch(cleanSerial, ownerSerial, value => value.toUpperCase())
      ) {
        return ownerResponse(res);
      }

      // Non-owner POST requests use the same Redis license records as GET.
      return await verifyCustomer(cleanPhone, cleanSerial, res);
    }

    // Keep the existing GET contract unchanged for the website and older clients.
    const phone = String(req.query.phone || "").trim();
    const serial = String(req.query.serial || "").trim();
    return await verifyCustomer(phone, serial, res);
  } catch (error) {
    console.error("Verification error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Verification service temporarily unavailable"
    });
  }
}
