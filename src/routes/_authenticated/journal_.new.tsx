import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { analyzeChart } from "@/lib/ai.functions";
import { toast } from "sonner";
import { ArrowLeft, Camera, ImageIcon, Loader2, Sparkles, Check } from "lucide-react";

export const Route = createFileRoute("/_authenticated/journal_/new")({ component: NewTradePage });

const EMOTIONS = ["FOMO", "Confident", "Fear", "Revenge", "Disciplined"];

function NewTradePage() {
  const navigate = useNavigate();
  const analyze = useServerFn(analyzeChart);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [emotion, setEmotion] = useState<string | null>(null);
  const [pnl, setPnl] = useState("");
  const [rr, setRr] = useState("");
  const [outcome, setOutcome] = useState<"win" | "loss" | "breakeven">("win");
  const [, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<{ asset?: string; direction?: string; entry?: number; stop_loss?: number; take_profit?: number; strategy?: string; rr?: number; reasoning?: string } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Auto-open camera on mount (mobile capture)
  useEffect(() => {
    const t = setTimeout(() => cameraInputRef.current?.click(), 250);
    return () => clearTimeout(t);
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setAnalyzing(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const path = `${userData.user.id}/${Date.now()}-${f.name.replace(/[^a-z0-9.]/gi, "_")}`;
      const { error: upErr } = await supabase.storage.from("trade-charts").upload(path, f);
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from("trade-charts").getPublicUrl(path);
      setImageUrl(pub.publicUrl);
      const result = await analyze({ data: { imageUrl: pub.publicUrl } });
      setAnalysis(result);
      if (result.rr) setRr(String(result.rr));
      toast.success("Chart analysiert");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Analyse fehlgeschlagen");
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async () => {
    if (!title) return toast.error("Titel fehlt");
    setSaving(true);
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");
      const { error } = await supabase.from("trades").insert({
        user_id: userData.user.id,
        title,
        notes: notes || null,
        emotion,
        outcome,
        pnl: pnl ? Number(pnl) : null,
        rr: rr ? Number(rr) : null,
        image_url: imageUrl,
        asset: analysis?.asset ?? null,
        direction: (analysis?.direction === "long" || analysis?.direction === "short") ? analysis.direction : null,
        entry: analysis?.entry ?? null,
        stop_loss: analysis?.stop_loss ?? null,
        take_profit: analysis?.take_profit ?? null,
        strategy: analysis?.strategy ?? null,
        ai_analysis: analysis ?? null,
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

  return (
    <div className="px-5 pt-12 pb-8">
      <button onClick={() => navigate({ to: "/journal" })} className="mb-4 flex h-10 w-10 items-center justify-center rounded-2xl glass">
        <ArrowLeft className="h-4 w-4" />
      </button>
      <h1 className="text-2xl font-bold">Neuer Trade</h1>
      <p className="mt-1 text-sm text-muted-foreground">Chart hochladen — AI macht den Rest</p>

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
        {analyzing && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70 backdrop-blur-sm">
            <div className="flex items-center gap-2 rounded-full glass-strong px-4 py-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              AI analysiert…
            </div>
          </div>
        )}
      </div>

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

      {analysis && (
        <div className="mt-4 glass rounded-3xl p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
            <Sparkles className="h-4 w-4 text-primary" />
            AI-Analyse
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <Stat label="Asset" value={analysis.asset} />
            <Stat label="Richtung" value={analysis.direction} />
            <Stat label="Entry" value={analysis.entry} />
            <Stat label="Stop Loss" value={analysis.stop_loss} />
            <Stat label="Take Profit" value={analysis.take_profit} />
            <Stat label="RR" value={analysis.rr} />
            <div className="col-span-2">
              <Stat label="Strategie" value={analysis.strategy} />
            </div>
          </div>
          {analysis.reasoning && (
            <p className="mt-3 rounded-2xl bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
              {analysis.reasoning}
            </p>
          )}
        </div>
      )}

      <div className="mt-5 space-y-3">
        <Field label="Titel" value={title} onChange={setTitle} placeholder="z.B. BTC Long Breakout" />
        <Field label="Notizen" value={notes} onChange={setNotes} placeholder="Was hast du gesehen?" textarea />

        <div>
          <label className="text-xs uppercase tracking-wider text-muted-foreground">Emotion</label>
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
          <label className="text-xs uppercase tracking-wider text-muted-foreground">Outcome</label>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(["win", "loss", "breakeven"] as const).map((o) => (
              <button
                key={o}
                onClick={() => setOutcome(o)}
                className={`rounded-2xl py-2.5 text-xs font-semibold capitalize transition-all ${
                  outcome === o
                    ? o === "win"
                      ? "bg-success text-success-foreground"
                      : o === "loss"
                      ? "bg-destructive text-destructive-foreground"
                      : "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="P/L €" value={pnl} onChange={setPnl} placeholder="0" type="number" />
          <Field label="RR" value={rr} onChange={setRr} placeholder="1.5" type="number" />
        </div>
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-semibold text-primary-foreground glow active:scale-[0.98] disabled:opacity-50"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        Trade speichern
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="rounded-2xl bg-secondary/40 p-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold">{value != null && value !== "" ? String(value) : "—"}</p>
    </div>
  );
}

function Field({
  label, value, onChange, placeholder, textarea, type = "text",
}: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; textarea?: boolean; type?: string;
}) {
  return (
    <div>
      <label className="text-xs uppercase tracking-wider text-muted-foreground">{label}</label>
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
