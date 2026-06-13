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
    const dataUrl = `data:${data.mime};base64,${data.audioBase64}`;
    const raw = await callLovableAI({
      model: "google/gemini-2.5-flash",
      messages: [
        {
          role: "system",
          content:
            "Transcribe the audio recording in English. Return ONLY the plain transcription text, without quotes, comments, or explanations.",
        },
        {
          role: "user",
          content: [
            { type: "text", text: "Transcribe:" },
            { type: "image_url", image_url: { url: dataUrl } },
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
    const system = `You are an experienced trading analyst. First decide whether the uploaded image is a readable trading chart. Reply with valid JSON in exactly this shape:
{
  "chart_detected": boolean,       // true ONLY if the image clearly shows a trading chart with readable price data
  "unreadable_reason": string,     // if chart_detected is false: short reason ("no_chart" | "blurry" | "low_quality" | "numbers_unreadable")
  "asset": string,                 // e.g. "NASDAQ", "BTCUSD", "EURUSD"
  "direction": "long" | "short",
  "entry": number,
  "stop_loss": number,
  "take_profit": number,           // the first/main TP
  "rr": number,                    // Risk/Reward to the main TP
  "confidence": number,            // 0-1
  "reasoning": string              // 1-2 sentence rationale
}
If the image is not a trading chart, or is too blurry / low quality to read the numbers reliably, set chart_detected=false, fill unreadable_reason, and omit asset/direction/entry/stop_loss/take_profit/rr. If a single value is not clearly visible, omit just that field. Do NOT guess outcome (Win/Loss), strategy, emotion, notes or tags — the user does that themselves.`;
    let raw: string;
    try {
      raw = await callLovableAI({
        model: "google/gemini-2.5-flash",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: "Analyze this chart." },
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
