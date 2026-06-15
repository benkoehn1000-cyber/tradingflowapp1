import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callLovableAI } from "./ai-gateway";

export const transcribeAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ audioBase64: z.string().min(1).max(8_000_000), mime: z.string().min(1).max(64) }).parse(d),
  )
  .handler(async ({ data }) => {
    // Map browser MediaRecorder mime → provider audio format
    const m = (data.mime || "").toLowerCase();
    let format: "webm" | "mp4" | "mp3" | "wav" | "ogg" | "m4a" | "aac" | "flac" = "webm";
    if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) format = "m4a";
    else if (m.includes("mpeg") || m.includes("mp3")) format = "mp3";
    else if (m.includes("wav")) format = "wav";
    else if (m.includes("ogg")) format = "ogg";
    else if (m.includes("flac")) format = "flac";

    const raw = await callLovableAI({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content:
            "You are a multilingual speech transcriber. Detect the spoken language automatically (German, English, French, Spanish, Italian, Portuguese, Dutch, Turkish, Arabic, Russian, Japanese, Chinese, or any other) and transcribe the audio verbatim in that same language, preserving punctuation. If multiple languages are spoken, keep each phrase in its original language. Return ONLY the plain transcription text — no quotes, no labels, no comments.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe this audio:" },
            { type: "input_audio", input_audio: { data: data.audioBase64, format } },
          ],
        },
      ],
    });
    return { text: (raw ?? "").trim() };
  });


export const analyzeChart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        imageUrl: z.string().url().optional(),
        imageDataUrl: z.string().min(1).max(8_000_000).optional(),
      })
      .refine((value) => value.imageUrl || value.imageDataUrl, "Image required")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const imageSource = data.imageDataUrl ?? data.imageUrl;
    const system = `You are an expert trading analyst that reads screenshots of trading platforms (TradingView, MT4/5, Bybit, Binance, NinjaTrader, ThinkOrSwim, etc.). Your job is to extract trade setup data from the chart.

Be LENIENT about chart detection: most screenshots from any trading platform ARE valid charts even if compressed, dark-themed, or partially cropped. Only mark chart_detected=false if the image clearly contains no price chart at all (e.g. a selfie, a meme, plain text).

CRITICAL RULES FOR PRICE FIELDS (entry, stop_loss, take_profit):
- ONLY return a price if you can read the exact number from a position/order line label, an order box, a price tag on the y-axis pointer, or text shown directly on the chart.
- NEVER estimate, interpolate, round, or guess a price from the chart's y-axis scale or candle position. If no explicit numeric label is visible for a level, OMIT that field entirely.
- The "entry" is the price labeled on the entry/position line (often a horizontal line with a price tag). "stop_loss" is labeled on the SL line (usually red). "take_profit" is labeled on the TP line (usually green).
- If there is no position/order overlay on the chart, omit entry, stop_loss, take_profit, and rr.
- Only compute "rr" if you have all three exact prices from labels; otherwise omit it.
- "asset" must be copied verbatim from the symbol shown in the platform UI (top-left ticker, tab title). Do not invent.
- "direction" only when clearly indicated by a colored position box, "Long/Short" label, or SL above/below entry.

Reply with valid JSON:
{
  "chart_detected": boolean,
  "unreadable_reason": string,     // only if chart_detected=false: "no_chart" | "blurry"
  "asset": string,
  "direction": "long" | "short",
  "entry": number,
  "stop_loss": number,
  "take_profit": number,
  "rr": number,
  "confidence": number,            // 0..1 — lower it sharply if any price was inferred rather than read
  "reasoning": string              // briefly cite where each number came from (e.g. "entry from blue line tag 19245.5")
}
Omit any field you cannot read with certainty. Do NOT guess outcome, strategy, emotion, notes, or tags.`;
    let raw: string;
    try {
      raw = await callLovableAI({
        model: "google/gemini-2.5-pro",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: "Read this trading chart screenshot and extract the trade setup. Be generous — assume it IS a chart unless obviously something else." },
              { type: "image_url", image_url: { url: imageSource } },
            ],
          },
        ],
      });
    } catch (error) {
      console.error("Chart analysis failed", error);
      throw new Error("Analyse konnte nicht gestartet werden. Bitte versuch es mit einem Screenshot oder einem anderen Foto erneut.");
    }
    try {
      return JSON.parse(raw);
    } catch {
      return { chart_detected: false, unreadable_reason: "parse_error", reasoning: raw, asset: null, direction: null };
    }
  });

export const chatAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        message: z.string().min(1).max(4000),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Save user message
    await supabase.from("chat_messages").insert({
      user_id: userId,
      role: "user",
      content: data.message,
    });

    // Build history
    const { data: history } = await supabase
      .from("chat_messages")
      .select("role, content")
      .eq("user_id", userId)
      .order("created_at", { ascending: true })
      .limit(30);

    const system = `You are TradeJourney AI, a friendly, precise trading coach. Answer questions about trading strategies, risk management, and psychology, and give constructive feedback. Reply in English, concise and clear, using Markdown.`;

    const reply = await callLovableAI({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: system },
        ...(history ?? []).map((m) => ({ role: m.role as "user" | "assistant", content: m.content })),
      ],
    });

    await supabase.from("chat_messages").insert({
      user_id: userId,
      role: "assistant",
      content: reply,
    });

    return { reply };
  });
