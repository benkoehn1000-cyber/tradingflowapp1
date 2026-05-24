import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { analyzeChart } from "@/lib/ai.functions";
import { toast } from "sonner";
import { ArrowLeft, Camera, ImageIcon, Loader2, Sparkles, Check, RotateCcw, Plus, X } from "lucide-react";
import { VoiceNote } from "@/components/VoiceNote";

export const Route = createFileRoute("/_authenticated/journal_/new")({ component: NewTradePage });

type Analysis = {
  asset?: string;
  direction?: "long" | "short";
  entry?: number;
  stop_loss?: number;
  take_profit?: number;
  rr?: number;
  confidence?: number;
  reasoning?: string;
};

type Stage = "capture" | "uploading" | "analyzing" | "done";

const EMOTIONS = ["FOMO", "Confident", "Fear", "Revenge", "Disciplined"];
const STRATEGIES = ["Breakout", "Pullback", "Reversal", "Trend", "Scalp", "Range"];

function NewTradePage() {
  const navigate = useNavigate();
  const analyze = useServerFn(analyzeChart);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [stage, setStage] = useState<Stage>("capture");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [saving, setSaving] = useState(false);

  // editable AI fields
  const [asset, setAsset] = useState("");
  const [direction, setDirection] = useState<"long" | "short">("long");
  const [entry, setEntry] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfits, setTakeProfits] = useState<string[]>([""]);
  const [rr, setRr] = useState("");
  const [outcome, setOutcome] = useState<"win" | "loss" | "breakeven" | null>(null);

  // user-only fields
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [strategy, setStrategy] = useState<string | null>(null);
  const [emotion, setEmotion] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");

  useEffect(() => {
    const t = setTimeout(() => cameraInputRef.current?.click(), 250);
    return () => clearTimeout(t);
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPreviewUrl(URL.createObjectURL(f));
    setStage("uploading");
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const path = `${userData.user.id}/${Date.now()}-${f.name.replace(/[^a-z0-9.]/gi, "_")}`;
      const { error: upErr } = await supabase.storage.from("trade-charts").upload(path, f);
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("trade-charts").getPublicUrl(path);
      setImageUrl(pub.publicUrl);
      setStage("analyzing");
      const result = (await analyze({ data: { imageUrl: pub.publicUrl } })) as Analysis;
      setAnalysis(result);
      setAsset(result.asset ?? "");
      if (result.direction === "long" || result.direction === "short") setDirection(result.direction);
      setEntry(result.entry != null ? String(result.entry) : "");
      setStopLoss(result.stop_loss != null ? String(result.stop_loss) : "");
      setTakeProfits(result.take_profit != null ? [String(result.take_profit)] : [""]);
      setRr(result.rr != null ? String(result.rr) : "");
      const dateStr = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
      const dir = (result.direction ?? "").charAt(0).toUpperCase() + (result.direction ?? "").slice(1);
      setTitle(`${result.asset ?? "Trade"} ${dir} ${dateStr}`.trim().replace(/\s+/g, " "));
      setStage("done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analyse fehlgeschlagen");
      setStage("capture");
      setPreviewUrl(null);
    }
  };

  const updateTp = (i: number, v: string) => setTakeProfits((p) => p.map((x, idx) => (idx === i ? v : x)));
  const addTp = () => setTakeProfits((p) => [...p, ""]);
  const removeTp = (i: number) => setTakeProfits((p) => (p.length === 1 ? [""] : p.filter((_, idx) => idx !== i)));

  const addTag = () => {
    const v = tagInput.trim();
    if (!v || tags.includes(v)) return setTagInput("");
    setTags((t) => [...t, v]);
    setTagInput("");
  };

  const handleSave = async () => {
    if (!title) return toast.error("Titel fehlt");
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const tps = takeProfits.map((t) => Number(t)).filter((n) => !isNaN(n) && n !== 0);
      const { error } = await supabase.from("trades").insert({
        user_id: userData.user.id,
        title,
        notes: notes || null,
        emotion,
        outcome,
        rr: rr ? Number(rr) : null,
        image_url: imageUrl,
        asset: asset || null,
        direction,
        entry: entry ? Number(entry) : null,
        stop_loss: stopLoss ? Number(stopLoss) : null,
        take_profit: tps[0] ?? null,
        take_profits: tps.length ? tps : null,
        strategy,
        tags: tags.length ? tags : null,
        ai_analysis: analysis,
      });
      if (error) throw error;
      toast.success("Trade gespeichert");
      navigate({ to: "/journal" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setStage("capture");
    setPreviewUrl(null);
    setImageUrl(null);
    setAnalysis(null);
  };

  return (
    <div className="px-5 pt-12 pb-8">
      <button onClick={() => navigate({ to: "/journal" })} className="mb-4 flex h-10 w-10 items-center justify-center rounded-2xl glass">
        <ArrowLeft className="h-4 w-4" />
      </button>
      <h1 className="text-2xl font-bold">Neuer Trade</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {stage === "capture" && "Foto aufnehmen — AI extrahiert die Trade-Daten"}
        {stage === "uploading" && "Bild wird hochgeladen…"}
        {stage === "analyzing" && "AI analysiert deinen Chart…"}
        {stage === "done" && "Daten prüfen, Tags & Strategie ergänzen"}
      </p>

      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleFile} className="hidden" />
      <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />

      <div className="relative mt-6 flex aspect-video items-center justify-center overflow-hidden rounded-3xl glass border border-dashed border-border">
        {previewUrl ? (
          <img src={previewUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="text-center">
            <Camera className="mx-auto h-7 w-7 text-primary" />
            <p className="mt-2 text-sm font-medium">Chart scannen</p>
            <p className="text-xs text-muted-foreground">Kamera öffnet automatisch</p>
          </div>
        )}
        {(stage === "uploading" || stage === "analyzing") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/75 backdrop-blur-md">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/30 blur-xl animate-pulse" />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full glass-strong">
                {stage === "uploading" ? (
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                ) : (
                  <Sparkles className="h-6 w-6 text-primary animate-pulse" />
                )}
              </div>
            </div>
            <p className="text-sm font-semibold">
              {stage === "uploading" ? "Lade hoch…" : "AI ist am Arbeiten…"}
            </p>
            {stage === "analyzing" && (
              <p className="text-xs text-muted-foreground">Erkenne Asset, Entry, SL, TP</p>
            )}
          </div>
        )}
      </div>

      {stage === "capture" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={() => cameraInputRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-[0.98]">
            <Camera className="h-4 w-4" /> Foto aufnehmen
          </button>
          <button onClick={() => galleryInputRef.current?.click()} className="flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-[0.98]">
            <ImageIcon className="h-4 w-4" /> Aus Galerie
          </button>
        </div>
      )}

      {stage === "done" && (
        <>
          {/* AI-extracted data */}
          <div className="mt-4 glass rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Von AI erkannt
              </div>
              {typeof analysis?.confidence === "number" && (
                <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                  {Math.round((analysis.confidence ?? 0) * 100)}%
                </span>
              )}
            </div>

            <div className="space-y-3">
              <Field label="Asset" value={asset} onChange={setAsset} placeholder="BTCUSD" />

              <div>
                <Label>Richtung</Label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["long", "short"] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => setDirection(d)}
                      className={`rounded-2xl py-2.5 text-sm font-semibold capitalize transition-all ${
                        direction === d
                          ? d === "long"
                            ? "bg-success text-success-foreground"
                            : "bg-destructive text-destructive-foreground"
                          : "bg-secondary text-muted-foreground"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Entry" value={entry} onChange={setEntry} type="number" />
                <Field label="Stop Loss" value={stopLoss} onChange={setStopLoss} type="number" />
              </div>

              <div>
                <Label>Take Profits</Label>
                <div className="mt-2 space-y-2">
                  {takeProfits.map((tp, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-10 text-xs font-semibold text-muted-foreground">TP{i + 1}</span>
                      <input
                        type="number"
                        value={tp}
                        onChange={(e) => updateTp(i, e.target.value)}
                        placeholder="0.00"
                        className="flex-1 rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
                      />
                      <button onClick={() => removeTp(i)} className="flex h-10 w-10 items-center justify-center rounded-2xl bg-secondary text-muted-foreground active:scale-95">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                  <button onClick={addTp} className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border py-2.5 text-xs font-medium text-muted-foreground active:scale-[0.98]">
                    <Plus className="h-3.5 w-3.5" /> Weiteren TP hinzufügen
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="RR" value={rr} onChange={setRr} type="number" placeholder="1.5" />
                <div>
                  <Label>Outcome</Label>
                  <div className="mt-2 grid grid-cols-3 gap-1">
                    {(["win", "loss", "breakeven"] as const).map((o) => (
                      <button
                        key={o}
                        onClick={() => setOutcome(o)}
                        className={`rounded-xl py-2 text-[11px] font-semibold capitalize transition-all ${
                          outcome === o
                            ? o === "win"
                              ? "bg-success text-success-foreground"
                              : o === "loss"
                              ? "bg-destructive text-destructive-foreground"
                              : "bg-primary text-primary-foreground"
                            : "bg-secondary text-muted-foreground"
                        }`}
                      >
                        {o === "breakeven" ? "BE" : o}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {analysis?.reasoning && (
              <p className="mt-3 rounded-2xl bg-secondary/40 p-3 text-xs leading-relaxed text-muted-foreground">
                {analysis.reasoning}
              </p>
            )}
          </div>

          {/* User-only fields */}
          <div className="mt-4 space-y-4">
            <Field label="Titel" value={title} onChange={setTitle} placeholder="z.B. BTC Long Breakout" />
            <Field label="Notizen" value={notes} onChange={setNotes} placeholder="Was hast du gesehen?" textarea />

            <div>
              <Label>Strategie</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {STRATEGIES.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStrategy(strategy === s ? null : s)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      strategy === s ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Emotion</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {EMOTIONS.map((e) => (
                  <button
                    key={e}
                    onClick={() => setEmotion(emotion === e ? null : e)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                      emotion === e ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Tags</Label>
              <div className="mt-2 flex flex-wrap gap-2">
                {tags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-3 py-1.5 text-xs font-medium text-primary">
                    #{t}
                    <button onClick={() => setTags((ts) => ts.filter((x) => x !== t))}><X className="h-3 w-3" /></button>
                  </span>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addTag())}
                  placeholder="Tag hinzufügen…"
                  className="flex-1 rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
                />
                <button onClick={addTag} className="rounded-2xl bg-secondary px-4 text-sm font-semibold active:scale-95">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
            <button onClick={reset} className="flex items-center justify-center gap-2 rounded-2xl glass px-4 py-4 text-sm font-semibold active:scale-[0.98]">
              <RotateCcw className="h-4 w-4" />
            </button>
            <button onClick={handleSave} disabled={saving} className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-50">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Trade speichern
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <label className="text-xs uppercase tracking-wider text-muted-foreground">{children}</label>;
}

function Field({
  label, value, onChange, placeholder, textarea, type = "text",
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; textarea?: boolean; type?: string;
}) {
  return (
    <div>
      <Label>{label}</Label>
      {textarea ? (
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          rows={3}
          className="mt-2 w-full rounded-2xl bg-secondary p-3.5 text-sm outline-none ring-primary/40 focus:ring-2"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="mt-2 w-full rounded-2xl bg-secondary p-3.5 text-sm outline-none ring-primary/40 focus:ring-2"
        />
      )}
    </div>
  );
}
