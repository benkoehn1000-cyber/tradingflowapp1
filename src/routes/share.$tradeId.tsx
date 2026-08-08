import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { SharedTradeCard } from "@/components/SharedTradeCard";
import { getSharedTrade } from "@/lib/share.functions";
import { CURRENCY_SYMBOL } from "@/lib/currency";

// App store links — replace with real URLs when live
const APP_STORE_URL = "https://apps.apple.com/search?term=Trading%20Flow";
const PLAY_STORE_URL = "https://play.google.com/store/search?q=Trading%20Flow&c=apps";

export const Route = createFileRoute("/share/$tradeId")({
  component: SharePage,
  head: () => ({
    meta: [
      { title: "Shared Trade — Trading Flow" },
      {
        name: "description",
        content: "A trade shared from Trading Flow. Start your own AI-powered trading journal.",
      },
      { property: "og:title", content: "Shared Trade — Trading Flow" },
      { property: "og:description", content: "Check out this trade shared from Trading Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Shared Trade — Trading Flow" },
      { name: "twitter:description", content: "Check out this trade shared from Trading Flow." },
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
          <p className="mt-2 text-sm text-muted-foreground">
            This shared trade is no longer available.
          </p>
          <button
            onClick={handleDownload}
            className="mt-6 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
          >
            Get Trading Flow
          </button>
        </div>
      ) : (
        <div className="w-full max-w-sm">
          <button
            type="button"
            onClick={handleDownload}
            className="block w-full appearance-none border-0 bg-transparent p-0 text-left active:scale-[0.99] transition-transform"
            aria-label="Download Trading Flow"
          >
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
              stopLoss={trade.stop_loss}
              outcome={trade.outcome}
              username={trade.shared_by}
              currencySymbol={CURRENCY_SYMBOL(trade.currency)}
              width="100%"
            />
          </button>
        </div>
      )}
    </div>
  );
}
