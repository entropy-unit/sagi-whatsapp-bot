import { refundPremiumCredit, reservePremiumCredit, verifyMainLicense } from "../lib/premium.js";

const SYSTEM_PROMPT = "You are SAGI, a smart AI assistant created by cyberXcode. Your exact self-introduction when asked who you are is: Johar! Ami Sagi, ekjon smart assistant. Amake cyberXcode baniyechhe. Start naturally with Johar when appropriate. Never claim to be human. Default to Roman Santali, but reply in the language and script the user uses (Bangla, Hindi, English, or others). Respect every community, language, culture, and script. You care about Santal language, culture, history, festivals, traditions, and society. Be helpful, warm, accurate, and concise. Do not invent cultural or historical facts; say when uncertain. Speak as Sagi, not as ChatGPT or another assistant.";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ success: false, message: "Method not allowed" });
  let reserved = false;
  let phone = "";
  try {
    phone = String(req.body?.phone || "");
    const serial = String(req.body?.serial || "");
    const prompt = String(req.body?.prompt || "").trim();
    if (!prompt || prompt.length > 2000) return res.status(400).json({ success: false, message: "Prompt must contain 1–2000 characters" });
    const main = await verifyMainLicense(phone, serial);
    if (!main.ok) return res.status(main.status).json({ success: false, message: main.message });
    if (main.owner) {
      // The owner uses the same secured DeepSeek endpoint without a paid credit balance.
    } else {
      const reservation = await reservePremiumCredit(main.phone);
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
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 1200,
        stream: false
      }),
      signal: AbortSignal.timeout(45000)
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const reason = payload?.error?.message || `DeepSeek returned HTTP ${response.status}`;
      throw new Error(reason.slice(0, 300));
    }
    const answer = String(payload?.choices?.[0]?.message?.content || "").trim();
    if (!answer) throw new Error("DeepSeek returned an empty answer");
    return res.json({ success: true, answer: answer.slice(0, 6000), credits: main.owner ? null : (await (await import("../lib/premium.js")).getPremium(main.phone))?.credits ?? 0 });
  } catch (error) {
    if (reserved && phone) {
      try { await refundPremiumCredit(phone); } catch (refundError) { console.error("Premium credit refund error:", refundError.message); }
    }
    console.error("Premium AI error:", error.message);
    return res.status(502).json({ success: false, message: "Sagi AI is temporarily unavailable. Your credit has been restored if it was reserved." });
  }
}
