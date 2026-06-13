import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Download, Loader2 } from "lucide-react";
import { SharedTradeCard } from "@/components/SharedTradeCard";
import { getSharedTrade } from "@/lib/share.functions";
import logoAsset from "@/assets/logo.png.asset.json";

// App store links — replace with real URLs when live
const APP_STORE_URL = "https://apps.apple.com/search?term=Trading%20Flow";
const PLAY_STORE_URL = "https://play.google.com/store/search?q=Trading%20Flow&c=apps";

export const Route = createFileRoute("/share/$tradeId")({
  component: SharePage,
  head: () => ({
    meta: [
      { title: "Shared Trade — Trading Flow" },
      { name: "description", content: "A trade shared from Trading Flow. Start your own AI-powered trading journal." },
      { property: "og:title", content: "Shared Trade — Trading Flow" },
      { property: "og:description", content: "Check out this trade shared from Trading Flow." },
    ],
  }),
});

function getStoreUrl(): string {
  if (typeof navigator === "undefined") return APP_STORE_URL;
  const ua = navigator.userAgent || "";
  if (/android/i.test(ua)) return PLAY_STORE_URL;
  if (/iphone|ipad|ipod|mac os/i.test(ua)) return APP_STORE_URL;
  return APP_STORE_URL;
}

function SharePage() {
  const { tradeId } = Route.useParams();
  const { data: trade, isLoading } = useQuery({
    queryKey: ["share", tradeId],
    queryFn: () => getSharedTrade({ data: { tradeId } }),
  });

  const handleDownload = () => {
    window.location.href = getStoreUrl();
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : !trade ? (
        <div className="glass max-w-sm rounded-3xl p-8 text-center">
          <h1 className="text-lg font-semibold">Trade not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">This shared trade is no longer available.</p>
          <button
            onClick={handleDownload}
            className="mt-6 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Get Trading Flow
          </button>
        </div>
      ) : (
        <div className="flex w-full max-w-sm flex-col items-center gap-6">
          {/* Wordmark header */}
          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-2.5">
              <img src={logoAsset.url} alt="Trading Flow" className="h-7 w-7 object-contain" />
              <div className="text-[22px] font-bold leading-none tracking-tight">
                <span className="text-foreground">Trading</span>
                <span className="ml-1.5 text-[#5eead4]">Flow</span>
              </div>
            </div>
            <span className="rounded-full border border-border/40 bg-secondary/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Shared Trade
            </span>
          </div>

          <SharedTradeCard
            asset={trade.asset}
            direction={trade.direction}
            pnl={trade.pnl}
            tradedAt={trade.traded_at}
            imageUrl={trade.image_url}
            rr={trade.rr}
            strategy={trade.strategy}
            entry={trade.entry}
            takeProfit={trade.take_profit}
            username={trade.shared_by}
            width="100%"
          />

          {trade.shared_by && (
            <p className="-mt-2 text-[11px] uppercase tracking-widest text-muted-foreground">
              shared by @{trade.shared_by}
            </p>
          )}

          <button
            onClick={handleDownload}
            className="group inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-bold text-primary-foreground glow active:scale-95"
          >
            <Download className="h-4 w-4" />
            Download now
          </button>

          <p className="text-center text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Trading Flow · Track your trades
          </p>
        </div>
      )}
    </div>
  );
}
