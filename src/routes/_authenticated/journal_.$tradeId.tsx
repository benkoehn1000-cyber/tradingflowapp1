import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Trash2, TrendingUp, TrendingDown, Minus, Sparkles, Mic, FileText, Heart, Tag as TagIcon, Play, Pause, X, ZoomIn, Pencil, Check, Share, AlertTriangle, Download, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import { toPng } from "html-to-image";
import { SharedTradeCard } from "@/components/SharedTradeCard";
import { useAuth } from "@/hooks/use-auth";
import logoAsset from "@/assets/logo.png.asset.json";


export const Route = createFileRoute("/_authenticated/journal_/$tradeId")({
  component: TradeDetailPage,
});

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: "long" | "short" | null;
  outcome: "win" | "loss" | "breakeven" | null;
  pnl: number | null;
  rr: number | null;
  entry: number | null;
  stop_loss: number | null;
  take_profit: number | null;
  take_profits: number[] | null;
  strategy: string | null;
  emotion: string | null;
  notes: string | null;
  notes_audio_url: string | null;
  emotion_audio_url: string | null;
  tags: string[] | null;
  image_url: string | null;
  ai_analysis: { reasoning?: string; confidence?: number } | null;
  traded_at: string;
};

type EditForm = {
  asset: string;
  direction: "long" | "short" | null;
  outcome: "win" | "loss" | "breakeven" | null;
  pnl: string;
  rr: string;
  entry: string;
  stop_loss: string;
  take_profit: string;
  notes: string;
  emotion: string;
};

const EMPTY_FORM: EditForm = {
  asset: "",
  direction: null,
  outcome: null,
  pnl: "",
  rr: "",
  entry: "",
  stop_loss: "",
  take_profit: "",
  notes: "",
  emotion: "",
};

const tradeToForm = (t: Trade | null | undefined): EditForm =>
  t
    ? {
        asset: t.asset ?? "",
        direction: t.direction,
        outcome: t.outcome,
        pnl: t.pnl != null ? String(t.pnl) : "",
        rr: t.rr != null ? String(t.rr) : "",
        entry: t.entry != null ? String(t.entry) : "",
        stop_loss: t.stop_loss != null ? String(t.stop_loss) : "",
        take_profit: (t.take_profits?.[0] ?? t.take_profit) != null
          ? String(t.take_profits?.[0] ?? t.take_profit)
          : "",
        notes: t.notes ?? "",
        emotion: t.emotion ?? "",
      }
    : EMPTY_FORM;

const numOrNull = (v: string) => {
  const s = v.trim();
  if (!s) return null;
  const n = Number(s);
  return isNaN(n) ? null : n;
};

const TRANSPARENT_PIXEL =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

const fetchAsDataUrl = async (url: string) => {
  const response = await fetch(url, {
    mode: "cors",
    credentials: "omit",
    cache: "force-cache",
  });

  if (!response.ok) {
    throw new Error(`Could not load export asset: ${response.status}`);
  }

  const blob = await response.blob();

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not convert export asset"));
    reader.readAsDataURL(blob);
  });
};

const waitForImages = async (node: HTMLElement) => {
  const images = Array.from(node.querySelectorAll("img"));

  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete && img.naturalWidth > 0) {
            resolve();
            return;
          }

          const done = () => resolve();
          img.addEventListener("load", done, { once: true });
          img.addEventListener("error", done, { once: true });
        }),
    ),
  );
};

const formToPatch = (f: EditForm) => {
  const tp = numOrNull(f.take_profit);
  return {
    asset: f.asset.trim() || null,
    direction: f.direction,
    outcome: f.outcome,
    pnl: numOrNull(f.pnl),
    rr: numOrNull(f.rr),
    entry: numOrNull(f.entry),
    stop_loss: numOrNull(f.stop_loss),
    take_profit: tp,
    take_profits: tp != null ? [tp] : null,
    notes: f.notes.trim() || null,
    emotion: f.emotion.trim() || null,
  };
};

function TradeDetailPage() {
  const { tradeId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>(EMPTY_FORM);
  const [shareOpen, setShareOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [shareLogoSrc, setShareLogoSrc] = useState(logoAsset.url);
  const [shareImageSrc, setShareImageSrc] = useState<string | null>(null);
  const shareCardRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("display_name, username").eq("id", user!.id).maybeSingle();
      return data as { display_name: string | null; username: string | null } | null;
    },
  });

  const { data: trade, isLoading } = useQuery({
    queryKey: ["trade", tradeId],
    queryFn: async (): Promise<Trade | null> => {
      const { data, error } = await supabase
        .from("trades")
        .select("*")
        .eq("id", tradeId)
        .maybeSingle();
      if (error) throw error;
      return data as Trade | null;
    },
  });

  // hydrate form when trade loads or edit opens
  useEffect(() => {
    if (trade) setForm(tradeToForm(trade));
  }, [trade]);

  useEffect(() => {
    if (!shareOpen) return;

    let active = true;
    setShareLogoSrc(logoAsset.url);
    setShareImageSrc(trade?.image_url ?? null);

    void (async () => {
      const [logoResult, imageResult] = await Promise.allSettled([
        fetchAsDataUrl(logoAsset.url),
        trade?.image_url ? fetchAsDataUrl(trade.image_url) : Promise.resolve<string | null>(null),
      ]);

      if (!active) return;

      if (logoResult.status === "fulfilled") {
        setShareLogoSrc(logoResult.value);
      }

      if (imageResult.status === "fulfilled") {
        setShareImageSrc(imageResult.value);
      }
    })();

    return () => {
      active = false;
    };
  }, [shareOpen, trade?.image_url]);

  const save = useMutation({
    mutationFn: async () => {
      const patch = formToPatch(form);
      const { error } = await supabase.from("trades").update(patch).eq("id", tradeId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Trade updated");
      qc.invalidateQueries({ queryKey: ["trade", tradeId] });
      qc.invalidateQueries({ queryKey: ["trades"] });
      setEditing(false);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Update failed"),
  });

  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("trades").delete().eq("id", tradeId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Trade deleted");
      qc.invalidateQueries({ queryKey: ["trades"] });
      navigate({ to: "/journal" });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Delete failed"),
  });

  if (isLoading) {
    return (
      <div className="px-5 pt-12">
        <div className="h-10 w-10 rounded-2xl glass shimmer" />
        <div className="mt-6 h-48 rounded-3xl glass shimmer" />
        <div className="mt-3 h-32 rounded-3xl glass shimmer" />
      </div>
    );
  }

  if (!trade) {
    return (
      <div className="px-5 pt-12 text-center">
        <p className="text-sm text-muted-foreground">Trade not found.</p>
        <Link to="/journal" className="mt-4 inline-block rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Back to journey
        </Link>
      </div>
    );
  }

  const pnl = trade.pnl ?? 0;
  const isWin = pnl > 0 || trade.outcome === "win";
  const isLoss = pnl < 0 || trade.outcome === "loss";
  const Icon = isWin ? TrendingUp : isLoss ? TrendingDown : Minus;
  const color = isWin ? "text-success" : isLoss ? "text-destructive" : "text-muted-foreground";

  const headline = trade.asset
    ? `${trade.asset}${trade.direction ? " · " + trade.direction[0].toUpperCase() + trade.direction.slice(1) : ""}`
    : trade.title;



  return (
    <div className="px-5 pt-12 pb-8">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => navigate({ to: "/journal" })}
          className="flex h-10 w-10 items-center justify-center rounded-2xl glass active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-2">
          {editing ? (
            <>
              <button
                onClick={() => { setForm(tradeToForm(trade)); setEditing(false); }}
                className="flex items-center gap-1.5 rounded-2xl glass px-3 py-2 text-xs font-semibold text-muted-foreground active:scale-95"
              >
                <X className="h-3.5 w-3.5" /> Cancel
              </button>
              <button
                onClick={() => save.mutate()}
                disabled={save.isPending}
                className="flex items-center gap-1.5 rounded-2xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground active:scale-95 disabled:opacity-60"
              >
                <Check className="h-3.5 w-3.5" /> {save.isPending ? "Saving…" : "Save"}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setShareOpen(true)}
                className="flex items-center gap-1.5 rounded-2xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground active:scale-95 whitespace-nowrap"
              >
                <Share className="h-3.5 w-3.5" /> Share Trade
              </button>
              <button
                onClick={() => setEditing(true)}
                className="flex items-center gap-1.5 rounded-2xl glass px-3 py-2 text-xs font-semibold text-muted-foreground active:scale-95"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <button
                onClick={() => setConfirmDelete(true)}
                className="flex items-center gap-2 rounded-2xl bg-destructive px-3 py-2 text-xs font-semibold text-destructive-foreground active:scale-95"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>


      {/* Headline */}
      {editing ? (
        <div className="space-y-3">
          <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
            {new Date(trade.traded_at).toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <EditField label="Asset" value={form.asset} onChange={(v) => setForm({ ...form, asset: v })} placeholder="BTC" />
            <div>
              <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">Direction</p>
              <div className="grid grid-cols-2 gap-1.5">
                {(["long", "short"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setForm({ ...form, direction: form.direction === d ? null : d })}
                    className={`rounded-xl px-2 py-2 text-xs font-bold uppercase tracking-wider active:scale-95 ${
                      form.direction === d
                        ? d === "long" ? "bg-success text-success-foreground" : "bg-destructive text-destructive-foreground"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <EditField label="P&L (€)" value={form.pnl} onChange={(v) => setForm({ ...form, pnl: v })} type="number" placeholder="e.g. 125" />
            <EditField label="RR" value={form.rr} onChange={(v) => setForm({ ...form, rr: v })} type="number" placeholder="1.5" />
          </div>
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">Outcome</p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["win", "loss", "breakeven"] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setForm({ ...form, outcome: form.outcome === o ? null : o })}
                  className={`rounded-xl px-2 py-2 text-xs font-bold uppercase tracking-wider active:scale-95 ${
                    form.outcome === o
                      ? o === "win" ? "bg-success text-success-foreground" : o === "loss" ? "bg-destructive text-destructive-foreground" : "bg-secondary text-foreground"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {o}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
              {new Date(trade.traded_at).toLocaleDateString("en-US", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
            </p>
            <h1 className="mt-1 truncate text-3xl font-extrabold tracking-tight">{headline}</h1>
            <div className="mt-2 flex items-center gap-2">
              {trade.direction && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    trade.direction === "long" ? "bg-success/20 text-success" : "bg-destructive/20 text-destructive"
                  }`}
                >
                  {trade.direction}
                </span>
              )}
              {trade.outcome && (
                <span className="rounded-full bg-secondary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {trade.outcome}
                </span>
              )}
            </div>
          </div>
          <div className={`text-right ${color}`}>
            <div className="flex items-center justify-end gap-1.5">
              <Icon className="h-5 w-5" />
              <span className="text-3xl font-extrabold tabular-nums">
                {trade.pnl != null ? `${trade.pnl > 0 ? "+" : ""}${trade.pnl}€` : "—"}
              </span>
            </div>
            {trade.rr != null && (
              <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">RR {trade.rr}</p>
            )}
          </div>
        </div>
      )}

      {/* Chart */}
      {trade.image_url && (
        <button
          type="button"
          onClick={() => setZoomOpen(true)}
          className="group relative mt-4 block w-full overflow-hidden rounded-2xl border border-border/40 active:scale-[0.99]"
        >
          <img
            src={trade.image_url}
            alt=""
            className="aspect-video w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/30 via-transparent to-transparent" />
          <span className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/70 backdrop-blur-md">
            <ZoomIn className="h-3.5 w-3.5" />
          </span>
        </button>
      )}

      {zoomOpen && trade.image_url && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-background/95 backdrop-blur-md animate-fade-in"
          onClick={() => setZoomOpen(false)}
        >
          <button
            className="absolute right-4 top-12 flex h-10 w-10 items-center justify-center rounded-full bg-secondary"
            onClick={() => setZoomOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
          <img src={trade.image_url} alt="" className="max-h-[90vh] max-w-[95vw] object-contain" />
        </div>
      )}

      {/* Trade levels */}
      {editing ? (
        <div className="mt-4 grid grid-cols-3 gap-2">
          <EditField label="Entry" value={form.entry} onChange={(v) => setForm({ ...form, entry: v })} type="number" />
          <EditField label="Stop Loss" value={form.stop_loss} onChange={(v) => setForm({ ...form, stop_loss: v })} type="number" />
          <EditField label="Take Profit" value={form.take_profit} onChange={(v) => setForm({ ...form, take_profit: v })} type="number" />
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Stat label="Entry" value={trade.entry} />
            <Stat label="Stop Loss" value={trade.stop_loss} />
            <Stat label="Take Profit" value={trade.take_profits?.[0] ?? trade.take_profit} />
          </div>
          {trade.take_profits && trade.take_profits.length > 1 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {trade.take_profits.slice(1).map((tp, i) => (
                <span key={i} className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold tabular-nums">
                  TP{i + 2} {tp}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {/* Notes (memo transcript + audio) */}
      {editing ? (
        <Section icon={<FileText className="h-4 w-4 text-primary" />} title="Notes">
          {trade.notes_audio_url && <div className="mb-3"><AudioPlayer src={trade.notes_audio_url} /></div>}
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Notes…"
            rows={4}
            className="w-full rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
          />
        </Section>
      ) : (
        (trade.notes || trade.notes_audio_url) && (
          <Section icon={<FileText className="h-4 w-4 text-primary" />} title="Notes">
            {trade.notes_audio_url && <AudioPlayer src={trade.notes_audio_url} />}
            {trade.notes && (
              <p className={`whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 ${trade.notes_audio_url ? "mt-3" : ""}`}>
                {trade.notes}
              </p>
            )}
          </Section>
        )
      )}

      {/* Emotion */}
      {editing ? (
        <Section icon={<Heart className="h-4 w-4 text-primary" />} title="Emotion">
          {trade.emotion_audio_url && <div className="mb-3"><AudioPlayer src={trade.emotion_audio_url} /></div>}
          <textarea
            value={form.emotion}
            onChange={(e) => setForm({ ...form, emotion: e.target.value })}
            placeholder="How did you feel?"
            rows={3}
            className="w-full rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
          />
        </Section>
      ) : (
        (trade.emotion || trade.emotion_audio_url) && (
          <Section icon={<Heart className="h-4 w-4 text-primary" />} title="Emotion">
            {trade.emotion_audio_url && <AudioPlayer src={trade.emotion_audio_url} />}
            {trade.emotion && (
              <p className={`whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 ${trade.emotion_audio_url ? "mt-3" : ""}`}>
                {trade.emotion}
              </p>
            )}
          </Section>
        )
      )}

      {/* Tags */}
      {trade.tags && trade.tags.length > 0 && (
        <Section icon={<TagIcon className="h-4 w-4 text-primary" />} title="Tags">
          <div className="flex flex-wrap gap-1.5">
            {trade.tags.map((t) => (
              <span key={t} className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold">
                #{t}
              </span>
            ))}
          </div>
        </Section>
      )}

      {/* AI reasoning */}
      {trade.ai_analysis?.reasoning && (
        <Section icon={<Sparkles className="h-4 w-4 text-primary" />} title="AI insight">
          <p className="text-xs leading-relaxed text-muted-foreground">{trade.ai_analysis.reasoning}</p>
        </Section>
      )}

      {/* Empty-state hint */}
      {!trade.notes && !trade.emotion && (
        <div className="mt-6 rounded-3xl border border-dashed border-border/60 p-5 text-center text-xs text-muted-foreground">
          <Mic className="mx-auto mb-2 h-5 w-5" />
          No memo or notes were saved for this trade.
        </div>
      )}

      {shareOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-background/80 backdrop-blur-sm animate-fade-in sm:items-center overflow-y-auto"
          onClick={() => !exporting && setShareOpen(false)}
        >
          <div
            className="w-full max-w-sm p-3 pb-6 animate-slide-in-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="overflow-hidden rounded-3xl border border-border/40 bg-card/95 backdrop-blur-xl p-5">
              <div className="mb-4 flex items-center justify-between px-0.5">
                <div>
                  <h3 className="text-base font-bold leading-none">Share trade</h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">Save as image or share anywhere</p>
                </div>
                <button
                  onClick={() => !exporting && setShareOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full glass active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* The exportable card */}
              <div className="rounded-3xl overflow-hidden ring-1 ring-white/5">
                <div
                  ref={shareCardRef}
                  style={{
                    width: "100%",
                    background: "#121212",
                    padding: "26px 22px 24px",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                    color: "#fafafa",
                    boxSizing: "border-box",
                  }}
                >
                  <div style={{ marginBottom: 22, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <div
                      style={{
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: "1px solid rgba(255,255,255,0.08)",
                        background: "rgba(255,255,255,0.03)",
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: 1.4,
                        textTransform: "uppercase",
                        color: "rgba(255,255,255,0.68)",
                      }}
                    >
                      Share Trade
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <img
                        src={shareLogoSrc}
                        alt="Trading Flow logo"
                        style={{
                          width: 30,
                          height: 30,
                          objectFit: "contain",
                          display: "block",
                        }}
                      />
                      <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.5, lineHeight: 1 }}>
                        <span style={{ color: "#fafafa" }}>Trading</span>
                        <span style={{ color: "#99f6e4", marginLeft: 6 }}>Flow</span>
                      </div>
                    </div>
                  </div>

                  {/* Inner trade card */}
                  <SharedTradeCard
                    asset={trade.asset}
                    direction={trade.direction}
                    pnl={trade.pnl}
                    tradedAt={trade.traded_at}
                    imageUrl={shareImageSrc}
                    width="100%"
                    rr={trade.rr}
                    strategy={trade.strategy}
                    stopLoss={trade.stop_loss}
                  />

                  {/* Footer — glow box + username */}
                  <div style={{ marginTop: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
                    <div
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        letterSpacing: 3,
                        textTransform: "uppercase",
                        color: "#5eead4",
                        padding: "6px 18px",
                        borderRadius: 999,
                        border: "1px solid rgba(94,234,212,0.22)",
                        background: "rgba(94,234,212,0.06)",
                         boxShadow: "0 8px 20px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(255,255,255,0.03)",
                      }}
                    >
                      Download now
                    </div>
                    <div style={{ fontSize: 10.5, opacity: 0.45, letterSpacing: 0.3 }}>
                      shared by @{profile?.username || profile?.display_name || "trader"}
                    </div>
                  </div>
                </div>
              </div>



              <button
                onClick={async () => {
                  if (!shareCardRef.current) return;
                  setExporting(true);
                  try {
                    await waitForImages(shareCardRef.current);

                    const dataUrl = await toPng(shareCardRef.current, {
                      pixelRatio: 2,
                      cacheBust: true,
                      backgroundColor: "#0a0a0f",
                      skipFonts: true,
                      imagePlaceholder: TRANSPARENT_PIXEL,
                    });
                    const fileName = `trade-${trade.asset || "share"}-${Date.now()}.png`;

                    // Try native share with file (iOS / Android)
                    try {
                      const blob = await (await fetch(dataUrl)).blob();
                      const file = new File([blob], fileName, { type: "image/png" });
                      const navAny = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean; share?: (d: { files: File[]; title?: string }) => Promise<void> };
                      if (navAny.canShare?.({ files: [file] }) && navAny.share) {
                        await navAny.share({ files: [file], title: "My Trade" });
                        setExporting(false);
                        setShareOpen(false);
                        return;
                      }
                    } catch {
                      // fallback to download
                    }

                    const link = document.createElement("a");
                    link.download = fileName;
                    link.href = dataUrl;
                    link.click();
                    toast.success("Image downloaded");
                    setShareOpen(false);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : "Could not generate image");
                  } finally {
                    setExporting(false);
                  }
                }}
                disabled={exporting}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground active:scale-95 disabled:opacity-60"
              >
                {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {exporting ? "Preparing…" : "Download image"}
              </button>
            </div>
          </div>
        </div>
      )}

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="border-destructive/20 max-w-sm">
          <AlertDialogHeader>
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <AlertDialogTitle className="text-center">Delete this trade?</AlertDialogTitle>
            <AlertDialogDescription className="text-center">
              <span className="block font-semibold text-foreground">
                {trade.asset} · {trade.direction ? trade.direction.charAt(0).toUpperCase() + trade.direction.slice(1) : "—"}
              </span>
              <span className="block text-xs text-muted-foreground mt-1">
                {new Date(trade.traded_at).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })}
                {" · "}
                {new Date(trade.traded_at).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="block text-xs text-muted-foreground mt-1">
                P&L: {trade.pnl != null ? `${trade.pnl > 0 ? "+" : ""}${trade.pnl}€` : "—"}
              </span>
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col gap-2 sm:flex-col">
            <AlertDialogAction
              onClick={() => del.mutate()}
              disabled={del.isPending}
              className="w-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {del.isPending ? "Deleting…" : "Delete Trade"}
            </AlertDialogAction>
            <AlertDialogCancel className="w-full">Cancel</AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | null | undefined }) {
  return (
    <div className="rounded-2xl glass p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-bold tabular-nums">{value != null ? value : "—"}</p>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-3xl glass p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {icon}
        {title}
      </div>
      {children}
    </section>
  );
}

function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  const toggle = () => {
    const a = ref.current;
    if (!a) return;
    if (playing) a.pause();
    else a.play();
  };

  const fmt = (s: number) => {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60).toString().padStart(2, "0");
    return `${m}:${sec}`;
  };

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-secondary/60 p-2.5">
      <button
        type="button"
        onClick={toggle}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg active:scale-95"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-background/60">
          <div
            className="h-full rounded-full bg-primary transition-[width] duration-150"
            style={{ width: duration ? `${(progress / duration) * 100}%` : "0%" }}
          />
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
          <span>Voice memo</span>
          <span className="tabular-nums">{fmt(progress)} / {fmt(duration)}</span>
        </div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
        className="hidden"
      />
    </div>
  );
}

function EditField({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div>
      <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <input
        type={type}
        inputMode={type === "number" ? "decimal" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl bg-secondary px-3 py-2.5 text-sm font-semibold tabular-nums outline-none ring-primary/40 focus:ring-2"
      />
    </div>
  );
}
