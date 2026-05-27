import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";
import { SharedTradeCard } from "@/components/SharedTradeCard";
import { getSharedTrade } from "@/lib/share.functions";

export const Route = createFileRoute("/share/$tradeId")({
  component: SharePage,
  head: () => ({
    meta: [
      { title: "Shared Trade — TradeJourney AI" },
      { name: "description", content: "A trade shared from TradeJourney AI. Start your own AI-powered trading journal." },
    ],
  }),
});

function SharePage() {
  const { tradeId } = Route.useParams();
  const { data: trade, isLoading } = useQuery({
    queryKey: ["share", tradeId],
    queryFn: () => getSharedTrade({ data: { tradeId } }),
  });

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
      {isLoading ? (
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      ) : !trade ? (
        <div className="glass max-w-sm rounded-3xl p-8 text-center">
          <h1 className="text-lg font-semibold">Trade not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">This shared trade is no longer available.</p>
          <Link to="/" className="mt-6 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">
            Open TradeJourney
          </Link>
        </div>
      ) : (
        <div className="flex w-full max-w-sm flex-col items-center gap-6">
          <SharedTradeCard
            asset={trade.asset}
            direction={trade.direction}
            pnl={trade.pnl}
            tradedAt={trade.traded_at}
            imageUrl={trade.image_url}
            width="100%"
          />
          <Link
            to="/"
            className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground glow active:scale-95"
          >
            Create your own Journey
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <p className="text-center text-[11px] uppercase tracking-widest text-muted-foreground">
            TradeJourney AI
          </p>
        </div>
      )}
    </div>
  );
}
