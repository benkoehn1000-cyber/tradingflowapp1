// Server-only helper. Do not import from client code.
export async function callLovableAI(opts: {
  messages: Array<{ role: "system" | "user" | "assistant"; content: unknown }>;
  model?: string;
  response_format?: { type: "json_object" };
  timeoutMs?: number;
}) {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY missing");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(opts.timeoutMs ?? 60_000),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: opts.model ?? "google/gemini-2.5-flash",
      messages: opts.messages,
      response_format: opts.response_format,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    if (res.status === 429) throw new Error("Rate limit reached. Please try again later.");
    if (res.status === 402) throw new Error("AI credits exhausted.");
    throw new Error(`AI Gateway: ${res.status} ${text}`);
  }
  const json = await res.json();
  return json.choices?.[0]?.message?.content as string;
}
