import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { callLovableAI } from "./ai-gateway";

type ChartAnalysisResult = {
  chart_detected?: boolean;
  price_axis_readable?: boolean;
  unreadable_reason?: string | null;
  asset?: string | null;
  direction?: "long" | "short" | null;
  entry?: number | null;
  stop_loss?: number | null;
  take_profit?: number | null;
  take_profits?: number[] | null;
  confidence?: number | null;
  reasoning?: string | null;
};

export const transcribeAudio = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({ audioBase64: z.string().min(1).max(8_000_000), mime: z.string().min(1).max(64) })
      .parse(d),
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
        // Optional normalized line positions (0..1 from top of the image)
        entryY: z.number().min(0).max(1).optional(),
        stopLossY: z.number().min(0).max(1).optional(),
        takeProfitYs: z.array(z.number().min(0).max(1)).max(10).optional(),
      })
      .refine((value) => value.imageUrl || value.imageDataUrl, "Image required")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const imageSource = data.imageDataUrl ?? data.imageUrl;
    const hasMarks =
      data.entryY != null ||
      data.stopLossY != null ||
      (data.takeProfitYs && data.takeProfitYs.length > 0);

    const marksBlock = hasMarks
      ? `\n\nUSER-DRAWN LINES (normalized y from top of image, 0=top, 1=bottom):
${data.entryY != null ? `- entry line at y=${data.entryY.toFixed(4)}` : ""}
${data.stopLossY != null ? `- stop_loss line at y=${data.stopLossY.toFixed(4)}` : ""}
${(data.takeProfitYs ?? []).map((y, i) => `- take_profit_${i + 1} line at y=${y.toFixed(4)}`).join("\n")}

PRICE READING — the user's colored horizontal overlay lines are the source of truth:
1. BLUE line = entry, RED line = stop_loss, GREEN line(s) = take_profit values.
2. Ignore old platform position boxes, random labels, candles, or trade tool values if they are not on the colored overlay line.
3. For each colored line, read the price number exactly where that line crosses the chart's visible price scale/y-axis (right edge or left edge).
4. If the line is between two visible price labels, INTERPOLATE linearly between those two labels using the exact pixel height of the line. This is the normal case — do it instead of giving up.
5. If only labels above (or only below) the line are visible, extrapolate using the constant spacing between two known labels.
6. CRITICAL: prices may ONLY be returned when a readable price axis (numbers on the y-axis) exists. If you see the lines but NO readable price numbers anywhere, omit entry/stop_loss/take_profits completely and set price_axis_readable=false — never guess, never invent, never return placeholder numbers like 1, 100 or 0.
7. Conversely, if price numbers are visible but a line is missing, only return the fields for the lines that actually exist.
8. Keep the exact decimal precision and number format of the axis (e.g. 1.08423 for FX, 64 250.5 for BTC). Return plain numbers without thousand separators or currency symbols.`
      : "";

    const system = `You are an expert trading analyst that reads screenshots of trading platforms (TradingView, MT4/5, Bybit, Binance, NinjaTrader, ThinkOrSwim, cTrader, etc.).

THINK BEFORE ANSWERING. Work step by step internally:
1. Identify the platform and the layout (where is the ticker, where is the price axis, where is the time axis).
2. Locate the price axis and list the price labels you can actually read, together with their approximate vertical position.
3. Map every user-drawn line onto that scale and compute its price by interpolation.
4. Only then fill the JSON.

Be LENIENT about chart detection: most screenshots from any trading platform ARE valid charts even if compressed, blurry, dark-themed, rotated, photographed from a screen or partially cropped. Only set chart_detected=false if the image clearly contains no price chart at all (e.g. a selfie, a meme, plain text).

NEVER answer with a bare "not recognized". Always extract the maximum amount of information that IS readable and return it — partial results are valuable. Use every clue: ticker text, tab titles, watchlists, order panels, candle shapes, timeframe buttons, exchange logos, currency symbols, digit patterns (5 decimals ≈ FX, thousands ≈ BTC/indices).

RULES:
- "asset" must be copied verbatim from the symbol shown in the platform UI (top-left ticker, tab title, order panel). Normalise obvious OCR damage (e.g. "EURUSO" → "EURUSD", "8TCUSDT" → "BTCUSDT") but never invent a symbol that is not visible. Omit if truly not visible.
- "direction": infer from the user's colored lines if provided (stop_loss below entry = long; stop_loss above entry = short), else from a visible "Long/Short"/"Buy/Sell" label or a green/red position box. Otherwise omit.
- Prices and asset are INDEPENDENT: a missing price axis must not stop you from returning the asset or direction, and a missing ticker must not stop you from returning prices.${marksBlock}

Reply with valid JSON:
{
  "chart_detected": boolean,
  "price_axis_readable": boolean,
  "unreadable_reason": string,
  "asset": string,
  "direction": "long" | "short",
  "entry": number,
  "stop_loss": number,
  "take_profits": number[],
  "confidence": number,
  "reasoning": string
}
Omit any field you genuinely cannot read — but only after you really tried.`;

    const userText =
      "Read this trading chart screenshot and extract the trade setup. Reason carefully about the price axis before answering. Be generous — assume it IS a chart unless obviously something else. Return everything you can read, even if incomplete.";

    const runModel = async (model: string, timeoutMs: number) =>
      await callLovableAI({
        model,
        timeoutMs,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              { type: "text", text: userText },
              { type: "image_url", image_url: { url: imageSource } },
            ],
          },
        ],
      });

    const parse = (text: string) => {
      try {
        return JSON.parse(text) as ChartAnalysisResult;
      } catch {
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          try {
            return JSON.parse(match[0]) as ChartAnalysisResult;
          } catch {
            /* ignore */
          }
        }
        return null;
      }
    };

    const isWeak = (r: ChartAnalysisResult | null) =>
      !r || r.chart_detected === false || (r.asset == null && r.entry == null && r.stop_loss == null);

    let result: ChartAnalysisResult | null = null;
    let lastRaw = "";
    // Run a fast and a strong model in parallel; take the first good answer.
    const attempts = [
      runModel("google/gemini-2.5-flash", 25_000),
      runModel("google/gemini-3-flash-preview", 25_000),
    ];
    result = await new Promise<ChartAnalysisResult | null>((resolve) => {
      let pending = attempts.length;
      let fallback: ChartAnalysisResult | null = null;
      attempts.forEach((pr) =>
        pr
          .then((raw) => {
            if (raw) lastRaw = raw;
            const r = parse(raw);
            if (r && !isWeak(r)) return resolve(r);
            if (r && !fallback) fallback = r;
          })
          .catch((error) => console.error("Chart analysis attempt failed", error))
          .finally(() => {
            if (--pending === 0) resolve(fallback);
          }),
      );
    });

    if (!result) {
      if (!lastRaw) {
        throw new Error(
          "Analyse konnte nicht gestartet werden. Bitte versuch es mit einem Screenshot oder einem anderen Foto erneut.",
        );
      }
      return {
        chart_detected: false,
        unreadable_reason: "parse_error",
        reasoning: lastRaw,
        asset: null,
        direction: null,
      };
    }

    // Guard: never hand back invented prices when no price scale was readable.
    if (result.price_axis_readable === false) {
      delete result.entry;
      delete result.stop_loss;
      delete result.take_profits;
      delete result.take_profit;
    }

    return result;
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
        ...(history ?? []).map((m) => ({
          role: m.role as "user" | "assistant",
          content: m.content,
        })),
      ],
    });

    await supabase.from("chat_messages").insert({
      user_id: userId,
      role: "assistant",
      content: reply,
    });

    return { reply };
  });
