import { requireAdmin } from "../lib/auth.js";
import { createHash, createPublicKey, verify as cryptoVerify } from "node:crypto";
import {
  activatePremium, createPremiumKey, getPremium, listPremiumKeys,
  refundPremiumCredit, reservePremiumCredit, revokePremiumKey, revokePremiumUser,
  verifyMainLicense, normalizePremiumPhone
} from "../lib/premium.js";

async function callNormalAI(prompt) {
  const response = await fetch("https://text.pollinations.ai/openai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai",
      messages: [{ role: "user", content: prompt }]
    }),
    signal: AbortSignal.timeout(45000)
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(String(payload?.error?.message || `Normal AI returned HTTP ${response.status}`).slice(0, 300));
  }
  const answer = String(payload?.choices?.[0]?.message?.content || "").trim();
  if (!answer) throw new Error("Normal AI returned an empty answer");
  return answer;
}

const LAUNCHER_ISSUER = "https://sagi-whatsapp-bot.vercel.app";
const LAUNCHER_AUDIENCE = "saga-sagi-whatsapp-launcher";

function verifyLauncherRequest(req, phone) {
  try {
    const authorization = String(req.headers.authorization || "");
    if (!authorization.startsWith("Bearer ")) return false;
    const parts = authorization.slice(7).trim().split(".");
    if (parts.length !== 3) return false;
    const privateKey = String(process.env.LAUNCHER_ED25519_PRIVATE_KEY || "").replace(/\\n/g, "\n");
    if (!privateKey) return false;
    const publicKey = createPublicKey(privateKey);
    const input = parts[0] + "." + parts[1];
    if (!cryptoVerify(null, Buffer.from(input), publicKey, Buffer.from(parts[2], "base64url"))) return false;
    const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    const now = Math.floor(Date.now() / 1000);
    const expectedSub = createHash("sha256").update(String(phone)).digest("hex");
    return header.alg === "EdDSA" && claims.iss === LAUNCHER_ISSUER &&
      claims.aud === LAUNCHER_AUDIENCE && Number(claims.exp) > now &&
      Number(claims.iat) <= now + 30 && claims.sub === expectedSub;
  } catch { return false; }
}

const SYSTEM_PROMPT = "You are SAGI, a smart AI assistant created by cyberXcode. Your exact self-introduction when asked who you are is: Johar! Ami Sagi, ekjon smart assistant. Amake cyberXcode baniyechhe. Start naturally with Johar when appropriate. Never claim to be human. Default to Roman Santali, but reply in the language and script the user uses (Bangla, Hindi, English, or others). Respect every community, language, culture, and script. You care about Santal language, culture, history, festivals, traditions, and society. Be helpful, warm, accurate, and concise. Do not invent cultural or historical facts; say when uncertain. Speak as Sagi, not as ChatGPT or another assistant.";

export default async function handler(req, res) {
  const action = String(req.query?.action || req.body?.action || "");
  if (action === "keys") {
    if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
    if (!requireAdmin(req, res)) return;
    try { return res.json({ success: true, keys: await listPremiumKeys() }); }
    catch (error) {
      console.error("Admin Premium list error:", error.message);
      return res.status(500).json({ success: false, message: "Premium key service unavailable" });
    }
  }
  if (action === "create" || action === "revoke" || action === "revoke-user") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    if (!requireAdmin(req, res)) return;
    try {
      if (action === "create") {
        const created = await createPremiumKey();
        return res.status(201).json({ success: true, key: created.key, credits: 50, message: "One-time Premium License ID created. Copy it now; it will not be shown again." });
      }
      if (action === "revoke-user") {
        const revokedUser = await revokePremiumUser(req.body?.phone);
        if (!revokedUser) return res.status(404).json({ success: false, message: "Active Premium account not found" });
        return res.json({ success: true });
      }
      const revoked = await revokePremiumKey(req.body?.keyHash);
      if (!revoked) return res.status(404).json({ success: false, message: "Key not found, already used, or cannot be revoked" });
      return res.json({ success: true });
    } catch (error) {
      console.error("Admin Premium action error:", error.message);
      return res.status(500).json({ success: false, message: "Premium key service unavailable" });
    }
  }

  if (action === "activate") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    try {
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      if (main.owner) return res.status(403).json({ success: false, message: "Owner account does not need a Premium key" });
      const activated = await activatePremium({ phone: main.phone, premiumKey: req.body?.key, mainExpiresAt: main.expiresAt });
      if (!activated.ok) return res.status(activated.status).json({ success: false, message: activated.message });
      return res.json({ success: true, credits: activated.premium.credits, expiresAt: activated.premium.expiresAt });
    } catch (error) {
      console.error("Premium activation error:", error.message);
      return res.status(500).json({ success: false, message: "Premium activation service unavailable" });
    }
  }

  if (action === "status") {
    if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
    try {
      const main = await verifyMainLicense(req.query?.phone, req.query?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      if (!verifyLauncherRequest(req, main.phone)) return res.status(401).json({ success: false, message: "Valid launcher authorization token required" });
      const targetPhone = normalizePremiumPhone(req.query?.userPhone || main.phone);
      if (targetPhone.length < 8 || targetPhone.length > 15) return res.status(400).json({ success: false, message: "A valid WhatsApp userPhone is required" });
      const ownerPhone = normalizePremiumPhone(process.env.OWNER_PHONE);
      const isOwner = Boolean(main.owner && ownerPhone && targetPhone === ownerPhone && targetPhone === main.phone);
      if (isOwner) return res.json({ success: true, owner: true, active: true, unlimited: true });
      const premium = await getPremium(targetPhone);
      const active = Boolean(premium && premium.status === "active" &&
        (premium.expiresAt == null || Date.now() < Number(premium.expiresAt)) &&
        Number(premium.credits) > 0);
      return res.json({
        success: true, active, premiumExists: Boolean(premium),
        credits: Number(premium?.credits || 0), expiresAt: premium?.expiresAt ?? null,
        status: premium?.status || "not-activated"
      });
    } catch (error) {
      console.error("Premium status error:", error.message);
      return res.status(500).json({ success: false, message: "Premium status service unavailable" });
    }
  }

  if (action === "image") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });

    let reserved = false;
    let premiumPhone = "";
    try {
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      if (!verifyLauncherRequest(req, main.phone)) return res.status(401).json({ success: false, message: "Valid launcher authorization token required" });

      premiumPhone = normalizePremiumPhone(req.body?.userPhone);
      if (premiumPhone.length < 8 || premiumPhone.length > 15) {
        return res.status(400).json({ success: false, message: "A valid WhatsApp userPhone is required" });
      }

      const prompt = String(req.body?.prompt || "").trim();
      if (!prompt || prompt.length > 4000) {
        return res.status(400).json({ success: false, message: "Image prompt must contain 1–4000 characters" });
      }

      const ownerPhone = normalizePremiumPhone(process.env.OWNER_PHONE);
      // Owner bypass requires BOTH the owner bot license and the owner WhatsApp sender.
      // A normal licensed bot cannot claim the owner number through userPhone.
      const isOwner = Boolean(main.owner && ownerPhone && premiumPhone === ownerPhone && premiumPhone === main.phone);

      // Owner gets DeepSeek without credits. Users with no Premium record get free Normal AI.
      if (!isOwner) {
        const existingPremium = await getPremium(premiumPhone);
        if (!existingPremium) {
          const answer = await callNormalAI(prompt);
          return res.json({
            success: true,
            answer: answer.slice(0, 6000),
            owner: false,
            premium: false,
            credits: null
          });
        }
      }

      if (!isOwner) {
        const reservation = await reservePremiumCredit(premiumPhone);
        if (!reservation.ok) {
          return res.status(reservation.status).json({
            success: false,
            message: reservation.message,
            credits: reservation.credits
          });
        }
        reserved = true;
      }

      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error("OpenAI API key is not configured on the server");

      const imageModel = process.env.OPENAI_IMAGE_MODEL || "gpt-image-2";
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: imageModel,
          prompt,
          size: "1024x1024",
          quality: "high",
          output_format: "png",
          n: 1
        }),
        signal: AbortSignal.timeout(120000)
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const providerMessage = String(payload?.error?.message || `OpenAI returned HTTP ${response.status}`).slice(0, 300);
        throw new Error(providerMessage);
      }

      const imageBase64 = payload?.data?.[0]?.b64_json;
      if (!imageBase64 || typeof imageBase64 !== "string") {
        throw new Error("OpenAI did not return image data");
      }

      const premium = isOwner ? null : await getPremium(premiumPhone);
      return res.json({
        success: true,
        image: {
          mimeType: "image/png",
          base64: imageBase64
        },
        revisedPrompt: payload?.data?.[0]?.revised_prompt || prompt,
        owner: isOwner,
        credits: isOwner ? null : Number(premium?.credits || 0)
      });
    } catch (error) {
      if (reserved && premiumPhone) {
        try {
          await refundPremiumCredit(premiumPhone);
        } catch (refundError) {
          console.error("Premium image credit refund error:", refundError.message);
        }
      }
      console.error("Premium image generation error:", error.message);
      return res.status(502).json({
        success: false,
        message: "Sagi image generation is temporarily unavailable. Your credit has been restored if it was reserved."
      });
    }
  }

  if (action === "chat") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    let reserved = false;
    let premiumPhone = "";
    try {
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      if (!verifyLauncherRequest(req, main.phone)) return res.status(401).json({ success: false, message: "Valid launcher authorization token required" });

      premiumPhone = normalizePremiumPhone(req.body?.userPhone);
      if (premiumPhone.length < 8 || premiumPhone.length > 15) {
        return res.status(400).json({ success: false, message: "A valid WhatsApp userPhone is required" });
      }

      const prompt = String(req.body?.prompt || "").trim();
      if (!prompt || prompt.length > 2000) {
        return res.status(400).json({ success: false, message: "Prompt must contain 1–2000 characters" });
      }

      const ownerPhone = normalizePremiumPhone(process.env.OWNER_PHONE);
      // Owner bypass requires BOTH the owner bot license and the owner WhatsApp sender.
      // A normal licensed bot cannot claim the owner number through userPhone.
      const isOwner = Boolean(main.owner && ownerPhone && premiumPhone === ownerPhone && premiumPhone === main.phone);

      if (!isOwner) {
        const reservation = await reservePremiumCredit(premiumPhone);
        if (!reservation.ok) {
          return res.status(reservation.status).json({
            success: false,
            message: reservation.message,
            credits: reservation.credits
          });
        }
        reserved = true;
      }

      const apiKey = process.env.DEEPSEEK_API_KEY;
      if (!apiKey) throw new Error("DeepSeek API key is not configured on the server");
      const response = await fetch("https://api.deepseek.com/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "deepseek-flash",
          messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: prompt }],
          temperature: 0.7, max_tokens: 1200, stream: false
        }),
        signal: AbortSignal.timeout(45000)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error((payload?.error?.message || `DeepSeek returned HTTP ${response.status}`).slice(0, 300));
      const answer = String(payload?.choices?.[0]?.message?.content || "").trim();
      if (!answer) throw new Error("DeepSeek returned an empty answer");

      const premium = isOwner ? null : await getPremium(premiumPhone);
      return res.json({
        success: true,
        answer: answer.slice(0, 6000),
        owner: isOwner,
        credits: isOwner ? null : Number(premium?.credits || 0)
      });
    } catch (error) {
      if (reserved && premiumPhone) {
        try { await refundPremiumCredit(premiumPhone); }
        catch (refundError) { console.error("Premium AI credit refund error:", refundError.message); }
      }
      console.error("Premium AI error:", error.message);
      return res.status(502).json({
        success: false,
        message: "Sagi AI is temporarily unavailable. Your credit has been restored if it was reserved."
      });
    }
  }

  return res.status(400).json({ success: false, message: "Unknown Premium action" });
}
