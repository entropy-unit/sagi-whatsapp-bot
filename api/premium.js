import { requireAdmin } from "../lib/auth.js";
import {
  activatePremium, createPremiumKey, getPremium, listPremiumKeys,
  refundPremiumCredit, reservePremiumCredit, revokePremiumKey, revokePremiumUser, verifyMainLicense
} from "../lib/premium.js";

const SYSTEM_PROMPT = "You are SAGI, a smart AI assistant created by cyberXcode. Your exact self-introduction when asked who you are is: Johar! Ami Sagi, ekjon smart assistant. Amake cyberXcode baniyechhe. Start naturally with Johar when appropriate. Never claim to be human. Default to Roman Santali, but reply in the language and script the user uses (Bangla, Hindi, English, or others). Respect every community, language, culture, and script. You care about Santal language, culture, history, festivals, traditions, and society. Be helpful, warm, accurate, and concise. Do not invent cultural or historical facts; say when uncertain. Speak as Sagi, not as ChatGPT or another assistant.";

export default async function handler(req, res) {
  const action = String(req.query?.action || "");
  
  // ─── ADMIN ACTIONS ───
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
        return res.status(201).json({ success: true, key: created.key, credits: 50, message: "One-time Premium License ID created." });
      }
      if (action === "revoke-user") {
        const revokedUser = await revokePremiumUser(req.body?.phone);
        if (!revokedUser) return res.status(404).json({ success: false, message: "Active Premium account not found" });
        return res.json({ success: true });
      }
      const revoked = await revokePremiumKey(req.body?.keyHash);
      if (!revoked) return res.status(404).json({ success: false, message: "Key not found or already used" });
      return res.json({ success: true });
    } catch (error) {
      console.error("Admin Premium action error:", error.message);
      return res.status(500).json({ success: false, message: "Premium key service unavailable" });
    }
  }

  // ─── ACTIVATE PREMIUM ───
  if (action === "activate") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    try {
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      
      // 💡 FIX: Owner can activate for others (targetPhone). Normal users activate for themselves (main.phone).
      const targetPhone = req.body?.targetPhone 
        ? String(req.body.targetPhone).replace(/\D/g, '') 
        : main.phone;

      const activated = await activatePremium({ 
        phone: targetPhone, 
        premiumKey: req.body?.key, 
        mainExpiresAt: main.expiresAt 
      });
      
      if (!activated.ok) return res.status(activated.status).json({ success: false, message: activated.message });
      return res.json({ success: true, credits: activated.premium.credits, expiresAt: activated.premium.expiresAt });
    } catch (error) {
      console.error("Premium activation error:", error.message);
      return res.status(500).json({ success: false, message: "Premium activation service unavailable" });
    }
  }

  // ─── STATUS CHECK ───
  if (action === "status") {
    if (req.method !== "GET") return res.status(405).json({ success: false, message: "Method not allowed" });
    try {
      const main = await verifyMainLicense(req.query?.phone, req.query?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      
      if (main.owner) return res.json({ success: true, owner: true, active: true, unlimited: true });
      
      const premium = await getPremium(main.phone);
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

  // ─── CHAT (DeepSeek AI) ───
  if (action === "chat") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    let reserved = false;
    let targetUser = "";
    
    try {
      const prompt = String(req.body?.prompt || "").trim();
      if (!prompt || prompt.length > 2000) return res.status(400).json({ success: false, message: "Prompt must contain 1–2000 characters" });
      
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      
      // 💡 FIX: Use the user's phone number (userPhone) for credit deduction, not the bot's license phone
      targetUser = String(req.body?.userPhone || main.phone).replace(/\D/g, '');
      const ownerPhone = String(process.env.OWNER_PHONE || "").replace(/\D/g, '');
      const isOwnerUser = targetUser === ownerPhone;

      if (!isOwnerUser) {
        const reservation = await reservePremiumCredit(targetUser);
        if (!reservation.ok) return res.status(reservation.status).json({ success: false, message: reservation.message, credits: reservation.credits });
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
      
      const remainingCredits = isOwnerUser ? null : (await getPremium(targetUser))?.credits ?? 0;
      return res.json({ success: true, answer: answer.slice(0, 6000), credits: remainingCredits });
      
    } catch (error) {
      if (reserved && targetUser) {
        try { await refundPremiumCredit(targetUser); } catch (refundError) { console.error("Premium credit refund error:", refundError.message); }
      }
      console.error("Premium AI error:", error.message);
      return res.status(502).json({ success: false, message: "Sagi AI is temporarily unavailable. Your credit has been restored." });
    }
  }

  // ─── IMAGE GENERATION (OpenAI DALL-E) ───
  if (action === "image") {
    if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
    let reserved = false;
    let targetUser = "";
    
    try {
      const prompt = String(req.body?.prompt || "").trim();
      if (!prompt) return res.status(400).json({ success: false, message: "Prompt required" });
      
      const main = await verifyMainLicense(req.body?.phone, req.body?.serial);
      if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
      
      targetUser = String(req.body?.userPhone || main.phone).replace(/\D/g, '');
      const ownerPhone = String(process.env.OWNER_PHONE || "").replace(/\D/g, '');
      const isOwnerUser = targetUser === ownerPhone;

      if (!isOwnerUser) {
        const reservation = await reservePremiumCredit(targetUser);
        if (!reservation.ok) return res.status(reservation.status).json({ success: false, message: reservation.message, credits: reservation.credits });
        reserved = true;
      }
      
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) throw new Error("OpenAI API key is not configured");
      
      const response = await fetch("https://api.openai.com/v1/images/generations", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "dall-e-3",
          prompt: prompt.slice(0, 3900),
          n: 1,
          size: "1024x1024",
          quality: "hd",
          style: "vivid"
        })
      });
      
      const data = await response.json();
      if (!response.ok) throw new Error(data.error?.message || "OpenAI Error");
      
      const remainingCredits = isOwnerUser ? null : (await getPremium(targetUser))?.credits ?? 0;
      return res.json({ success: true, imageUrl: data.data[0].url, credits: remainingCredits });
      
    } catch (error) {
      if (reserved && targetUser) {
        try { await refundPremiumCredit(targetUser); } catch (refundError) { console.error("Premium credit refund error:", refundError.message); }
      }
      console.error("Image generation error:", error.message);
      return res.status(500).json({ success: false, message: error.message.slice(0, 300) });
    }
  }

  return res.status(400).json({ success: false, message: "Unknown Premium action" });
      }
