import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ArrowLeft, Trash2, TrendingUp, TrendingDown, Minus, Sparkles, Mic, FileText, Heart, Tag as TagIcon, Play, Pause, X, ZoomIn } from "lucide-react";
import { toast } from "sonner";
import { useRef, useState } from "react";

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

function TradeDetailPage() {
  const { tradeId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);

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
    <div className="px-5 pt-12 pb-32">
      <div className="mb-4 flex items-center justify-between">
        <button
          onClick={() => navigate({ to: "/journal" })}
          className="flex h-10 w-10 items-center justify-center rounded-2xl glass active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          onClick={() => (confirmDelete ? del.mutate() : setConfirmDelete(true))}
          className={`flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold transition-all active:scale-95 ${
            confirmDelete ? "bg-destructive text-destructive-foreground" : "glass text-muted-foreground"
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {confirmDelete ? "Tap again to confirm" : "Delete"}
        </button>
      </div>

      {/* Headline */}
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

      {/* Chart */}
      {trade.image_url && (
        <div className="mt-5 overflow-hidden rounded-3xl glass">
          <img src={trade.image_url} alt="" className="w-full object-cover" />
        </div>
      )}

      {/* Trade levels */}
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

      {/* Notes (memo transcript) */}
      {trade.notes && (
        <Section icon={<FileText className="h-4 w-4 text-primary" />} title="Notes">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{trade.notes}</p>
        </Section>
      )}

      {/* Emotion */}
      {trade.emotion && (
        <Section icon={<Heart className="h-4 w-4 text-primary" />} title="Emotion">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">{trade.emotion}</p>
        </Section>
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
