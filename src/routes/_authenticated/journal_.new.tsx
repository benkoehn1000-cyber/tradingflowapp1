import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { analyzeChart } from "@/lib/ai.functions";
import { toast } from "sonner";
import { ArrowLeft, Camera, ImageIcon, Loader2, Sparkles, Check, RotateCcw } from "lucide-react";

export const Route = createFileRoute("/_authenticated/journal_/new")({ component: NewTradePage });

type Analysis = {
  title?: string;
  asset?: string;
  direction?: "long" | "short";
  entry?: number;
  stop_loss?: number;
  take_profit?: number;
  strategy?: string;
  rr?: number;
  outcome?: "win" | "loss" | "breakeven";
  pnl?: number;
  emotion?: string;
  notes?: string;
  confidence?: number;
  reasoning?: string;
};

type Stage = "capture" | "uploading" | "analyzing" | "done";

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

  // Auto-open camera on mount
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
      setStage("done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analyse fehlgeschlagen");
      setStage("capture");
      setPreviewUrl(null);
    }
  };

  const handleSave = async () => {
    if (!analysis) return;
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const { error } = await supabase.from("trades").insert({
        user_id: userData.user.id,
        title: analysis.title || `${analysis.asset ?? "Trade"} ${analysis.direction ?? ""}`.trim(),
        notes: analysis.notes ?? null,
        emotion: analysis.emotion ?? null,
        outcome: analysis.outcome ?? "breakeven",
        pnl: analysis.pnl ?? null,
        rr: analysis.rr ?? null,
        image_url: imageUrl,
        asset: analysis.asset ?? null,
        direction: analysis.direction ?? null,
        entry: analysis.entry ?? null,
        stop_loss: analysis.stop_loss ?? null,
        take_profit: analysis.take_profit ?? null,
        strategy: analysis.strategy ?? null,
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
        {stage === "capture" && "Foto aufnehmen — AI macht den Rest"}
        {stage === "uploading" && "Bild wird hochgeladen…"}
        {stage === "analyzing" && "AI analysiert deinen Chart…"}
        {stage === "done" && "Fertig — prüfen & speichern"}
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
              <p className="text-xs text-muted-foreground">Erkenne Asset, Entry, SL, TP, Strategie</p>
            )}
          </div>
        )}
      </div>

      {stage === "capture" && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-3 text-sm font-semibold text-primary-foreground active:scale-[0.98]"
          >
            <Camera className="h-4 w-4" /> Foto aufnehmen
          </button>
          <button
            type="button"
            onClick={() => galleryInputRef.current?.click()}
            className="flex items-center justify-center gap-2 rounded-2xl bg-secondary py-3 text-sm font-semibold active:scale-[0.98]"
          >
            <ImageIcon className="h-4 w-4" /> Aus Galerie
          </button>
        </div>
      )}

      {stage === "done" && analysis && (
        <>
          <div className="mt-4 glass rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                AI-Analyse
              </div>
              {typeof analysis.confidence === "number" && (
                <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-[10px] font-semibold text-primary">
                  {Math.round((analysis.confidence ?? 0) * 100)}% sicher
                </span>
              )}
            </div>

            {analysis.title && (
              <p className="mb-3 text-base font-semibold">{analysis.title}</p>
            )}

            <div className="grid grid-cols-2 gap-2 text-xs">
              <Stat label="Asset" value={analysis.asset} />
              <Stat label="Richtung" value={analysis.direction} accent={analysis.direction === "long" ? "text-success" : analysis.direction === "short" ? "text-destructive" : undefined} />
              <Stat label="Entry" value={analysis.entry} />
              <Stat label="Stop Loss" value={analysis.stop_loss} />
              <Stat label="Take Profit" value={analysis.take_profit} />
              <Stat label="RR" value={analysis.rr} />
              <Stat label="Outcome" value={analysis.outcome} />
              <Stat label="P/L €" value={analysis.pnl} />
              <div className="col-span-2">
                <Stat label="Strategie" value={analysis.strategy} />
              </div>
              <div className="col-span-2">
                <Stat label="Emotion" value={analysis.emotion} />
              </div>
            </div>

            {analysis.notes && (
              <p className="mt-3 rounded-2xl bg-secondary/50 p-3 text-xs leading-relaxed">
                {analysis.notes}
              </p>
            )}
            {analysis.reasoning && (
              <p className="mt-2 rounded-2xl bg-secondary/30 p-3 text-xs leading-relaxed text-muted-foreground">
                {analysis.reasoning}
              </p>
            )}
          </div>

          <div className="mt-6 grid grid-cols-[auto_1fr] gap-2">
            <button
              onClick={reset}
              className="flex items-center justify-center gap-2 rounded-2xl glass px-4 py-4 text-sm font-semibold active:scale-[0.98]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              Trade speichern
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: unknown; accent?: string }) {
  return (
    <div className="rounded-2xl bg-secondary/40 p-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={`mt-0.5 truncate text-sm font-semibold capitalize ${accent ?? ""}`}>
        {value != null && value !== "" ? String(value) : "—"}
      </p>
    </div>
  );
}
