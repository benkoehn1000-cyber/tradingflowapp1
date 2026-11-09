import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { createTradeShare } from "@/lib/share.functions";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  ArrowLeft,
  Trash2,
  TrendingUp,
  TrendingDown,
  Minus,
  Sparkles,
  Mic,
  FileText,
  Heart,
  Tag as TagIcon,
  Play,
  Pause,
  X,
  ZoomIn,
  Pencil,
  Check,
  Share,
  AlertTriangle,
  Link2,
  CheckCheck,
  Share2,
  Plus,
  StickyNote,
  AlertCircle,
} from "lucide-react";
import { toBlob } from "html-to-image";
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

import { SharedTradeCard } from "@/components/SharedTradeCard";
import { VoiceNote } from "@/components/VoiceNote";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import logoAsset from "@/assets/logo.png.asset.json";
import { removeTruncatedWords, cn } from "@/lib/utils";
import { useAccountCurrency } from "@/hooks/use-account-currency";
import { useAccountEquity } from "@/hooks/use-account-equity";

export const Route = createFileRoute("/_authenticated/journal_/$tradeId")({
  component: TradeDetailPage,
  head: () => ({ meta: [
    { title: "Trade Details — Trading Flow" },
    { name: "description", content: "Review your trade, chart and personal journal memos in Trading Flow." },
    { property: "og:title", content: "Trade Details — Trading Flow" },
    { property: "og:description", content: "Review your trade, chart and personal journal memos in Trading Flow." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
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
  mood: "positive" | "neutral" | "negative" | null;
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
  mood: "positive" | "neutral" | "negative" | null;
  image_url: string | null;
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
  mood: null,
  image_url: null,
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
        take_profit:
          (t.take_profits?.[0] ?? t.take_profit) != null
            ? String(t.take_profits?.[0] ?? t.take_profit)
            : "",
        notes: t.notes ?? "",
        emotion: t.emotion ?? "",
        mood: t.mood ?? null,
        image_url: t.image_url ?? null,
      }
    : EMPTY_FORM;

const numOrNull = (v: string) => {
  const s = v.trim();
  if (!s) return null;
  const n = Number(s);
  return isNaN(n) ? null : n;
};

const TRANSPARENT_PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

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
    mood: f.mood,
    image_url: f.image_url,
  };
};

async function uploadTradeChart(file: File, userId: string) {
  const ext =
    (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage
    .from("trade-charts")
    .upload(path, file, { contentType: file.type || "image/jpeg", upsert: true });
  if (upErr) throw upErr;
  const { data: signed, error: signErr } = await supabase.storage
    .from("trade-charts")
    .createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (signErr || !signed) throw signErr ?? new Error("Failed to sign URL");
  return signed.signedUrl;
}

function TradeDetailPage() {
  const { t } = useTranslation();
  const { symbol: cur } = useAccountCurrency();
  const { tradeId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<EditForm>(EMPTY_FORM);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareLogoSrc, setShareLogoSrc] = useState(logoAsset.url);
  const [shareImageSrc, setShareImageSrc] = useState<string | null>(null);
  const [addNoteOpen, setAddNoteOpen] = useState(false);
  const [pnlMode, setPnlMode] = useState<"pnl" | "balance">("pnl");
  const [balanceInput, setBalanceInput] = useState("");
  const equityWithout = useAccountEquity(tradeId);
  const [newNoteContent, setNewNoteContent] = useState("");
  const [memoField, setMemoField] = useState<"notes" | "emotion" | null>(null);
  const [memoText, setMemoText] = useState("");
  const shareCardRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();
  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("display_name, username, avatar_url")
        .eq("id", user!.id)
        .maybeSingle();
      return data as {
        display_name: string | null;
        username: string | null;
        avatar_url: string | null;
      } | null;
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

  const { data: extraNotes = [] } = useQuery({
    queryKey: ["trade-notes", tradeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("trade_notes")
        .select("id, content, created_at")
        .eq("trade_id", tradeId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as { id: string; content: string; created_at: string }[];
    },
  });

  const addNote = useMutation({
    mutationFn: async (content: string) => {
      if (!user?.id) throw new Error("Not signed in");
      const { error } = await supabase
        .from("trade_notes")
        .insert({ trade_id: tradeId, user_id: user.id, content });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("journal.noteAdded"));
      setNewNoteContent("");
      setAddNoteOpen(false);
      qc.invalidateQueries({ queryKey: ["trade-notes", tradeId] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : t("journal.noteSaveFailed")),
  });

  const saveMemo = useMutation({
    mutationFn: async ({ field, value }: { field: "notes" | "emotion"; value: string }) => {
      const { error } = await supabase
        .from("trades")
        .update(field === "notes" ? { notes: value } : { emotion: value })
        .eq("id", tradeId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(t("journal.memoSaved", "Saved"));
      setMemoField(null);
      setMemoText("");
      qc.invalidateQueries({ queryKey: ["trade", tradeId] });
      qc.invalidateQueries({ queryKey: ["trades"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Save failed"),
  });

  const deleteNote = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("trade_notes").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["trade-notes", tradeId] });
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
        <Link
          to="/journal"
          className="mt-4 inline-block rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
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
    ? `${removeTruncatedWords(trade.asset)}${trade.direction ? " · " + trade.direction[0].toUpperCase() + trade.direction.slice(1) : ""}`
    : removeTruncatedWords(trade.title);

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
                onClick={() => {
                  setForm(tradeToForm(trade));
                  setEditing(false);
                }}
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
            {new Date(trade.traded_at).toLocaleDateString("en-US", {
              weekday: "short",
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </p>
          <div className="grid grid-cols-2 gap-2">
            <EditField
              label="Asset"
              value={form.asset}
              onChange={(v) => setForm({ ...form, asset: v })}
              placeholder="BTC"
            />
            <div>
              <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                Direction
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {(["long", "short"] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => setForm({ ...form, direction: form.direction === d ? null : d })}
                    className={`rounded-xl px-2 py-2 text-xs font-bold uppercase tracking-wider active:scale-95 ${
                      form.direction === d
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
          </div>
          <div>
            <div className="mb-2 flex gap-1 rounded-2xl bg-secondary/60 p-1">
              {(
                [
                  { id: "pnl", label: "P&L" },
                  { id: "balance", label: t("newTrade.accountBalance") },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPnlMode(m.id)}
                  className={`flex-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                    pnlMode === m.id
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {pnlMode === "pnl" ? (
                <EditField
                  label={`P&L (${cur})`}
                  value={form.pnl}
                  onChange={(v) => setForm({ ...form, pnl: v })}
                  type="number"
                  placeholder="e.g. 125"
                />
              ) : (
                <EditField
                  label={`${t("newTrade.newBalance")} (${cur})`}
                  value={balanceInput}
                  onChange={(v) => {
                    setBalanceInput(v);
                    const n = Number(v);
                    if (!v.trim() || Number.isNaN(n) || equityWithout == null) return;
                    const diff = Math.round((n - equityWithout) * 100) / 100;
                    setForm((f) => ({
                      ...f,
                      pnl: String(diff),
                      outcome: diff > 0 ? "win" : diff < 0 ? "loss" : "breakeven",
                    }));
                  }}
                  type="number"
                  placeholder={equityWithout != null ? String(equityWithout) : "e.g. 10250"}
                />
              )}
              <EditField
                label="RR"
                value={form.rr}
                onChange={(v) => setForm({ ...form, rr: v })}
                type="number"
                placeholder="1.5"
              />
            </div>
            {pnlMode === "balance" && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                {equityWithout == null
                  ? t("newTrade.loadingBalance")
                  : `${t("newTrade.currentBalance")}: ${cur}${equityWithout.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} · P&L: ${
                      form.pnl.trim() && !Number.isNaN(Number(form.pnl))
                        ? `${Number(form.pnl) > 0 ? "+" : ""}${cur}${Math.abs(Number(form.pnl)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        : "—"
                    }`}
              </p>
            )}
          </div>
          <div>
            <p className="mb-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              Outcome
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["win", "loss", "breakeven"] as const).map((o) => (
                <button
                  key={o}
                  onClick={() => setForm({ ...form, outcome: form.outcome === o ? null : o })}
                  className={`rounded-xl px-2 py-2 text-xs font-bold uppercase tracking-wider active:scale-95 ${
                    form.outcome === o
                      ? o === "win"
                        ? "bg-success text-success-foreground"
                        : o === "loss"
                          ? "bg-destructive text-destructive-foreground"
                          : "bg-secondary text-foreground"
                      : "bg-secondary text-muted-foreground"
                  }`}
                >
                  {o === "breakeven" ? "BE" : o}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-widest text-muted-foreground">
              {new Date(trade.traded_at).toLocaleDateString("en-US", {
                weekday: "short",
                day: "2-digit",
                month: "short",
                year: "numeric",
              })}
            </p>
            <h1 className="mt-1 truncate text-3xl font-extrabold tracking-tight">{headline}</h1>
            <div className="mt-2 flex items-center gap-2">
              {trade.direction && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                    trade.direction === "long"
                      ? "bg-success/20 text-success"
                      : "bg-destructive/20 text-destructive"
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
                {trade.pnl != null
                  ? `${trade.pnl > 0 ? "+" : trade.pnl < 0 ? "−" : ""}${cur}${Math.abs(trade.pnl)}`
                  : "—"}
              </span>
            </div>
            {trade.rr != null && (
              <p className="mt-1 text-[11px] uppercase tracking-wider text-muted-foreground">
                RR {trade.rr}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Chart */}
      {editing ? (
        <ChartEditor
          value={form.image_url}
          userId={user?.id ?? null}
          onChange={(url) => setForm({ ...form, image_url: url })}
        />
      ) : (
        trade.image_url && (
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
        )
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
          <EditField
            label="Entry"
            value={form.entry}
            onChange={(v) => setForm({ ...form, entry: v })}
            type="number"
          />
          <EditField
            label="Stop Loss"
            value={form.stop_loss}
            onChange={(v) => setForm({ ...form, stop_loss: v })}
            type="number"
          />
          <EditField
            label="Take Profit"
            value={form.take_profit}
            onChange={(v) => setForm({ ...form, take_profit: v })}
            type="number"
          />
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
                <span
                  key={i}
                  className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold tabular-nums"
                >
                  TP{i + 2} {tp}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {/* Extra notes + add-note button */}
      {!editing && (
        <div className="mt-4 space-y-2">
          {extraNotes.map((n) => (
            <div key={n.id} className="rounded-2xl glass p-3">
              <div className="mb-1 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-muted-foreground">
                  <StickyNote className="h-3 w-3 text-primary" />
                  {new Date(n.created_at).toLocaleDateString(undefined, {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
                <button
                  onClick={() => deleteNote.mutate(n.id)}
                  className="flex h-6 w-6 items-center justify-center rounded-full text-muted-foreground active:scale-95 hover:text-destructive"
                  aria-label={t("journal.deleteNote")}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                {n.content}
              </p>
            </div>
          ))}
          <button
            onClick={() => setAddNoteOpen(true)}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border/60 bg-secondary/30 px-4 py-3 text-xs font-semibold text-muted-foreground active:scale-[0.99] hover:text-foreground hover:border-primary/40"
          >
            <Plus className="h-4 w-4" />
            {t("journal.addNote")}
          </button>
        </div>
      )}

      {/* Notes (memo transcript + audio) */}
      {editing ? (
        <Section icon={<FileText className="h-4 w-4 text-primary" />} title="Notes">
          {trade.notes_audio_url && (
            <div className="mb-3">
              <AudioPlayer src={trade.notes_audio_url} />
            </div>
          )}
          <textarea
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Notes…"
            rows={4}
            className="w-full rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
          />
        </Section>
      ) : (
        trade.notes || trade.notes_audio_url ? (
          <Section icon={<FileText className="h-4 w-4 text-primary" />} title="Notes">
            {trade.notes_audio_url && <AudioPlayer src={trade.notes_audio_url} />}
            {trade.notes && (
              <p
                className={`whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 ${trade.notes_audio_url ? "mt-3" : ""}`}
              >
                {trade.notes}
              </p>
            )}
          </Section>
        ) : (
          <MissingMemo
            tone="orange"
            icon={<FileText className="h-4 w-4" />}
            title="Notes"
            hint="Trade notes missing — tap to add"
            onAdd={() => {
              setMemoText("");
              setMemoField("notes");
            }}
          />
        )
      )}

      {/* Emotion */}
      {editing ? (
        <Section icon={<Heart className="h-4 w-4 text-primary" />} title="Emotion">
          {trade.emotion_audio_url && (
            <div className="mb-3">
              <AudioPlayer src={trade.emotion_audio_url} />
            </div>
          )}
          <textarea
            value={form.emotion}
            onChange={(e) => setForm({ ...form, emotion: e.target.value })}
            placeholder="How did you feel?"
            rows={3}
            className="w-full rounded-2xl bg-secondary p-3 text-sm outline-none ring-primary/40 focus:ring-2"
          />
          <div className="mt-3">
            <p className="mb-2 text-[10px] uppercase tracking-wider text-muted-foreground">
              Rate your trade
            </p>
            <MoodPicker value={form.mood} onChange={(m) => setForm({ ...form, mood: m })} />
          </div>
        </Section>
      ) : (
        trade.emotion || trade.emotion_audio_url ? (
          <Section icon={<Heart className="h-4 w-4 text-primary" />} title="Emotion">
            {trade.emotion_audio_url && <AudioPlayer src={trade.emotion_audio_url} />}
            {trade.emotion && (
              <p
                className={`whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 ${trade.emotion_audio_url ? "mt-3" : ""}`}
              >
                {trade.emotion}
              </p>
            )}
          </Section>
        ) : (
          <MissingMemo
            tone="orange"
            icon={<Heart className="h-4 w-4" />}
            title="Emotion"
            hint="Emotion memo missing — tap to add"
            onAdd={() => {
              setMemoText("");
              setMemoField("emotion");
            }}
          />
        )
      )}

      {/* Tags */}
      {trade.tags && trade.tags.length > 0 && (
        <Section icon={<TagIcon className="h-4 w-4 text-primary" />} title="Tags">
          <div className="flex flex-wrap gap-1.5">
            {trade.tags.map((t) => (
              <span
                key={t}
                className="rounded-full bg-secondary px-3 py-1 text-[11px] font-semibold"
              >
                #{t}
              </span>
            ))}
          </div>
        </Section>
      )}

      {/* AI reasoning */}
      {trade.ai_analysis?.reasoning && (
        <Section icon={<Sparkles className="h-4 w-4 text-primary" />} title="AI insight">
          <p className="text-xs leading-relaxed text-muted-foreground">
            {trade.ai_analysis.reasoning}
          </p>
        </Section>
      )}

      {/* Empty-state hint */}

      {shareOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto overscroll-contain bg-background/80 p-2 backdrop-blur-sm animate-fade-in"
          style={{ minHeight: "100dvh" }}
          onClick={() => setShareOpen(false)}
        >
          <div
            className="my-auto w-full max-w-sm animate-slide-in-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-3xl border border-border/40 bg-card/95 p-4 backdrop-blur-xl">
              <div className="mb-3 flex items-center justify-between px-0.5">
                <div>
                  <h3 className="text-lg font-bold leading-none">Share trade</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Choose how to share your trade
                  </p>
                </div>
                <button
                  onClick={() => setShareOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full glass active:scale-95"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Preview card */}
              <div className="mx-auto w-full overflow-hidden rounded-3xl ring-1 ring-white/5">
                <div
                  ref={shareCardRef}
                  style={{
                    width: "100%",
                    background: "#121212",
                    padding: "10px 8px",
                    fontFamily: "system-ui, -apple-system, sans-serif",
                    color: "#fafafa",
                    boxSizing: "border-box",
                  }}
                >
                  <SharedTradeCard
                    asset={trade.asset}
                    direction={trade.direction}
                    pnl={trade.pnl}
                    tradedAt={trade.traded_at}
                    imageUrl={shareImageSrc}
                    logoSrc={shareLogoSrc}
                    width="100%"
                    rr={trade.rr}
                    strategy={trade.strategy}
                    entry={trade.entry}
                    takeProfit={trade.take_profits?.[0] ?? trade.take_profit}
                    stopLoss={trade.stop_loss}
                    outcome={trade.outcome}
                    username={profile?.username ?? profile?.display_name ?? null}
                    currencySymbol={cur}
                    showCta={false}
                  />
                </div>
              </div>

              {/* iOS-style action list */}
              <ShareActions tradeId={trade.id} cardRef={shareCardRef} asset={trade.asset} />
            </div>
          </div>
        </div>
      )}

      {memoField && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in sm:items-center"
          onClick={() => setMemoField(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-border/40 bg-card/95 p-5 backdrop-blur-xl animate-slide-in-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  {memoField === "notes" ? <FileText className="h-4 w-4" /> : <Heart className="h-4 w-4" />}
                </span>
                <h3 className="text-base font-bold">{memoField === "notes" ? "Notes" : "Emotion"}</h3>
              </div>
              <button
                onClick={() => setMemoField(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full glass active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VoiceNote
              label={memoField === "notes" ? "Notes" : "Emotion"}
              value={memoText}
              onChange={setMemoText}
              placeholder={memoField === "notes" ? "What happened in this trade?" : "How did you feel?"}
            />
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setMemoField(null)}
                className="flex-1 rounded-2xl glass px-4 py-2.5 text-sm font-semibold text-muted-foreground active:scale-95"
              >
                {t("common.cancel")}
              </button>
              <button
                onClick={() => {
                  const c = memoText.trim();
                  if (!c || !memoField) return;
                  saveMemo.mutate({ field: memoField, value: c });
                }}
                disabled={saveMemo.isPending || !memoText.trim()}
                className="flex-1 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground active:scale-95 disabled:opacity-60"
              >
                {saveMemo.isPending ? t("common.saving") : t("common.save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {addNoteOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-background/80 p-4 backdrop-blur-sm animate-fade-in sm:items-center"
          onClick={() => setAddNoteOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-border/40 bg-card/95 p-5 backdrop-blur-xl animate-slide-in-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary/15 text-primary">
                  <StickyNote className="h-4 w-4" />
                </span>
                <h3 className="text-base font-bold">{t("journal.addNote")}</h3>
              </div>
              <button
                onClick={() => setAddNoteOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full glass active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VoiceNote
              label={t("journal.note")}
              value={newNoteContent}
              onChange={setNewNoteContent}
              placeholder={t("journal.notePlaceholder")}
            />
            <div className="mt-3 flex gap-2">
              <button
                onClick={() => setAddNoteOpen(false)}
                className="flex-1 rounded-2xl glass px-4 py-2.5 text-sm font-semibold text-muted-foreground active:scale-95"
              >
                {t("common.cancel")}
              </button>
              <button
                onClick={() => {
                  const c = newNoteContent.trim();
                  if (!c) return;
                  addNote.mutate(c);
                }}
                disabled={addNote.isPending || !newNoteContent.trim()}
                className="flex-1 rounded-2xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground active:scale-95 disabled:opacity-60"
              >
                {addNote.isPending ? t("common.saving") : t("common.save")}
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
                {removeTruncatedWords(trade.asset)} ·{" "}
                {trade.direction
                  ? trade.direction.charAt(0).toUpperCase() + trade.direction.slice(1)
                  : "—"}
              </span>
              <span className="block text-xs text-muted-foreground mt-1">
                {new Date(trade.traded_at).toLocaleDateString("de-DE", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}
                {" · "}
                {new Date(trade.traded_at).toLocaleTimeString("de-DE", {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span className="block text-xs text-muted-foreground mt-1">
                P&L:{" "}
                {trade.pnl != null
                  ? `${trade.pnl > 0 ? "+" : trade.pnl < 0 ? "−" : ""}${cur}${Math.abs(trade.pnl)}`
                  : "—"}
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

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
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

type Mood = "positive" | "neutral" | "negative" | null;

function MoodPicker({ value, onChange }: { value: Mood; onChange: (m: Mood) => void }) {
  const items = [
    { key: "positive" as const, color: "#10b981", mouth: "smile" as const },
    { key: "neutral" as const, color: "#f59e0b", mouth: "flat" as const },
    { key: "negative" as const, color: "#ef4444", mouth: "frown" as const },
  ];
  return (
    <div className="grid grid-cols-3 gap-3">
      {items.map((item) => {
        const active = value === item.key;
        return (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(active ? null : item.key)}
            className={`flex items-center justify-center rounded-2xl py-3 transition-all active:scale-[0.96] ${
              active ? "ring-2 ring-white/30 bg-white/5" : "bg-secondary"
            }`}
            style={active ? { boxShadow: `0 0 0 2px ${item.color}` } : undefined}
            aria-label={item.key}
          >
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="18" fill={item.color} />
              <circle cx="14" cy="16" r="2" fill="#0b0b0b" />
              <circle cx="26" cy="16" r="2" fill="#0b0b0b" />
              {item.mouth === "smile" && (
                <path
                  d="M13 24 Q20 30 27 24"
                  stroke="#0b0b0b"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
              {item.mouth === "flat" && (
                <path d="M13 25 L27 25" stroke="#0b0b0b" strokeWidth="2.2" strokeLinecap="round" />
              )}
              {item.mouth === "frown" && (
                <path
                  d="M13 27 Q20 21 27 27"
                  stroke="#0b0b0b"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </svg>
          </button>
        );
      })}
    </div>
  );
}

function ChartEditor({
  value,
  userId,
  onChange,
}: {
  value: string | null;
  userId: string | null;
  onChange: (url: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    if (!userId) {
      toast.error("Not signed in");
      return;
    }
    setUploading(true);
    try {
      const url = await uploadTradeChart(file, userId);
      onChange(url);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mt-4">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />
      {value ? (
        <div className="relative overflow-hidden rounded-2xl border border-border/40">
          <img src={value} alt="" className="aspect-video w-full object-cover" />
          <div className="absolute right-2 top-2 flex gap-1.5">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="flex items-center gap-1 rounded-full bg-background/80 px-3 py-1.5 text-[11px] font-semibold backdrop-blur-md active:scale-95 disabled:opacity-60"
            >
              <Pencil className="h-3 w-3" /> {uploading ? "Uploading…" : "Replace"}
            </button>
            <button
              type="button"
              onClick={() => onChange(null)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-destructive/90 text-destructive-foreground backdrop-blur-md active:scale-95"
              aria-label="Remove image"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border/60 bg-secondary/30 text-xs font-semibold text-muted-foreground active:scale-[0.99] hover:text-foreground hover:border-primary/40 disabled:opacity-60"
        >
          <Plus className="h-6 w-6" />
          {uploading ? "Uploading…" : "Add chart image"}
        </button>
      )}
    </div>
  );
}

function AudioPlayer({ src }: { src: string }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  const toggle = async () => {
    const a = ref.current;
    if (!a) return;
    if (playing) {
      a.pause();
      return;
    }
    try {
      setFailed(false);
      await a.play();
    } catch {
      setFailed(true);
    }
  };


  const fmt = (s: number) => {
    if (!isFinite(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60)
      .toString()
      .padStart(2, "0");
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
          <span>{failed ? "Playback failed" : "Voice memo"}</span>
          {failed ? (
            <a
              href={src}
              target="_blank"
              rel="noreferrer"
              className="normal-case text-primary underline"
            >
              Open
            </a>
          ) : (
            <span className="tabular-nums">
              {fmt(progress)} / {fmt(duration)}
            </span>
          )}
        </div>
      </div>
      <audio
        ref={ref}
        src={src}
        preload="auto"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onError={() => setFailed(true)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (isFinite(d) && d > 0) setDuration(d);
        }}
        onDurationChange={(e) => {
          const d = e.currentTarget.duration;
          if (isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setProgress(e.currentTarget.currentTime);
          const d = e.currentTarget.duration;
          if (isFinite(d) && d > 0) setDuration(d);
        }}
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

const SHARE_BASE_URL = "https://tradingflow.store";

function ShareActions({
  tradeId,
  cardRef,
  asset,
}: {
  tradeId: string;
  cardRef: React.RefObject<HTMLDivElement | null>;
  asset: string | null;
}) {
  const [busy, setBusy] = useState<null | "share" | "link">(null);
  const [copied, setCopied] = useState(false);
  const createShare = useServerFn(createTradeShare);
  const shareToken = useRef<string | null>(null);
  const ensureShareUrl = async () => {
    if (!shareToken.current) {
      const { token } = await createShare({ data: { tradeId } });
      shareToken.current = token;
    }
    return `${SHARE_BASE_URL}/share/${shareToken.current}`;
  };
  const filename = `tradingflow-${(asset ?? "trade").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${tradeId.slice(0, 6)}.png`;
  const dataUrlCache = useRef(new Map<string, string>());

  const urlToDataUrl = async (url: string) => {
    const cached = dataUrlCache.current.get(url);
    if (cached) return cached;

    const response = await fetch(url, {
      mode: "cors",
      credentials: "omit",
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Could not load export image: ${response.status}`);
    const blob = await response.blob();
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Could not convert export image"));
      reader.readAsDataURL(blob);
    });
    dataUrlCache.current.set(url, dataUrl);
    return dataUrl;
  };

  const inlineImages = async (root: HTMLElement) => {
    const imgs = Array.from(root.querySelectorAll("img"));
    await Promise.all(
      imgs.map(async (img) => {
        const src = img.getAttribute("src");
        if (!src || src.startsWith("data:")) return;
        try {
          const dataUrl = await urlToDataUrl(src);
          img.setAttribute("src", dataUrl);
          img.setAttribute("srcset", "");
          img.removeAttribute("crossorigin");
          await img.decode().catch(() => {});
        } catch {
          // ignore single image failure
        }
      }),
    );

    // Also inline CSS background-image url(...) on the root and descendants.
    const all = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
    await Promise.all(
      all.map(async (el) => {
        const bg = el.style.backgroundImage || getComputedStyle(el).backgroundImage;
        const urls = Array.from(bg.matchAll(/url\(["']?(.+?)["']?\)/g)).map((match) => match[1]);
        if (!urls.length) return;
        try {
          let nextBg = bg;
          for (const url of urls) {
            if (url.startsWith("data:")) continue;
            const dataUrl = await urlToDataUrl(url);
            nextBg = nextBg.replace(url, dataUrl);
          }
          el.style.backgroundImage = nextBg;
        } catch {
          // ignore
        }
      }),
    );

    await waitForImages(root);
  };

  const renderBlob = async () => {
    if (!cardRef.current) throw new Error("Card not ready");
    await document.fonts?.ready?.catch(() => undefined);
    await inlineImages(cardRef.current);
    // Render twice — first call primes layout/fonts, second produces final image
    await toBlob(cardRef.current, {
      pixelRatio: 3,
      backgroundColor: "#121212",
      includeQueryParams: true,
      fetchRequestInit: { cache: "no-store" },
    });
    const blob = await toBlob(cardRef.current, {
      pixelRatio: 3,
      backgroundColor: "#121212",
      includeQueryParams: true,
      fetchRequestInit: { cache: "no-store" },
    });
    if (!blob) throw new Error("Could not render image");
    return blob;
  };

  const shareImage = async () => {
    setBusy("share");
    try {
      const blob = await renderBlob();
      await ensureShareUrl();
      const file = new File([blob], filename, { type: "image/png" });
      const navAny = navigator as Navigator & {
        canShare?: (d: { files?: File[] }) => boolean;
        share?: (d: {
          files?: File[];
          url?: string;
          title?: string;
          text?: string;
        }) => Promise<void>;
      };
      if (navAny.share && navAny.canShare?.({ files: [file] })) {
        await navAny.share({
          files: [file],
          title: "My Trade",
          text: "Check out my trade on Trading Flow",
        });
      } else {
        // Fallback: download
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        toast.success("Image saved");
      }
    } catch (e: unknown) {
      if ((e as { name?: string })?.name !== "AbortError") {
        toast.error("Could not share image");
      }
    } finally {
      setBusy(null);
    }
  };

  const copyLink = async () => {
    setBusy("link");
    try {
      const shareUrl = await ensureShareUrl();
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Link copied");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy link");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-4">
      {/* iOS-style horizontal action row */}
      <div className="flex items-stretch gap-2">
        <button
          onClick={shareImage}
          disabled={busy !== null}
          className="flex flex-1 flex-col items-center gap-1.5 rounded-2xl bg-secondary/50 p-3 backdrop-blur-xl transition-colors active:bg-white/5 disabled:opacity-60"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
            <Share2 className="h-5 w-5" />
          </span>
          <span className="text-[12px] font-semibold leading-tight">Share image</span>
          {busy === "share" ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
          ) : null}
        </button>

        <button
          onClick={copyLink}
          disabled={busy !== null}
          className="flex flex-1 flex-col items-center gap-1.5 rounded-2xl bg-secondary/50 p-3 backdrop-blur-xl transition-colors active:bg-white/5 disabled:opacity-60"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15 text-primary">
            {copied ? <CheckCheck className="h-5 w-5" /> : <Link2 className="h-5 w-5" />}
          </span>
          <span className="text-[12px] font-semibold leading-tight">
            {copied ? "Link copied" : "Copy link"}
          </span>
          {busy === "link" && !copied ? (
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-foreground" />
          ) : null}
        </button>
      </div>
    </div>
  );
}

const MEMO_TONES = {
  red: {
    card: "border-destructive/45 bg-destructive/10",
    iconWrap: "bg-destructive/15 text-destructive ring-1 ring-inset ring-destructive/30",
    ring: "border-destructive/60 text-destructive",
    glow: "shadow-[0_0_18px_-6px_var(--destructive)]",
  },
  orange: {
    card: "border-warning/45 bg-warning/10",
    iconWrap: "bg-warning/15 text-warning ring-1 ring-inset ring-warning/30",
    ring: "border-warning/60 text-warning",
    glow: "shadow-[0_0_18px_-6px_var(--warning)]",
  },
} as const;

function MissingMemo({
  icon,
  title,
  hint,
  tone,
  onAdd,
}: {
  icon: React.ReactNode;
  title: string;
  hint: string;
  tone: keyof typeof MEMO_TONES;
  onAdd: () => void;
}) {
  const toneCls = MEMO_TONES[tone];
  return (
    <button
      type="button"
      onClick={onAdd}
      className={cn(
        "mt-4 flex w-full items-center gap-3 rounded-3xl border border-dashed p-4 text-left active:scale-[0.99]",
        toneCls.card,
      )}
    >
      <span
        className={cn(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
          toneCls.iconWrap,
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>
      <span
        className={cn(
          "relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          toneCls.glow,
        )}
      >
        <span className={cn("memo-ring-pulse absolute inset-0 rounded-full border-2", toneCls.ring)} />
        <AlertCircle className={cn("h-7 w-7", toneCls.ring)} />
      </span>
      <Plus className="h-4 w-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
