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
  .inputValidator((d) => z.object({ imageUrl: z.string().url() }).parse(d))
  .handler(async ({ data }) => {
    const system = `You are an experienced trading analyst. Analyze the chart screenshot and extract ONLY the trade data visible in the chart. Reply with valid JSON in exactly this shape:
{
  "asset": string,                // e.g. "NASDAQ", "BTCUSD", "EURUSD"
  "direction": "long" | "short",
  "entry": number,
  "stop_loss": number,
  "take_profit": number,          // the first/main TP
  "rr": number,                   // Risk/Reward to the main TP
  "confidence": number,           // 0-1
  "reasoning": string             // 1-2 sentence rationale
}
If a value is not clearly visible, omit the field. Do NOT guess outcome (Win/Loss), strategy, emotion, notes or tags — the user does that themselves.`;
    const raw = await callLovableAI({
      model: "google/gemini-2.5-flash",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        {
          role: "user",
          content: [
            { type: "text", text: "Analysiere diesen Chart." },
            { type: "image_url", image_url: { url: data.imageUrl } },
          ],
        },
      ],
    });
    try {
      return JSON.parse(raw);
    } catch {
      return { reasoning: raw, asset: null, direction: null };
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

    const system = `Du bist TradeJourney AI, ein freundlicher, präziser Trading-Coach. Beantworte Fragen zu Trading-Strategien, Risk-Management, Psychologie und gibst konstruktives Feedback. Antworte auf Deutsch, kurz und klar mit Markdown.`;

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
