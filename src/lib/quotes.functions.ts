import { createServerFn } from "@tanstack/react-start";
import { setResponseHeaders } from "@tanstack/react-start/server";

export type Quote = {
  symbol: string;
  label: string;
  price: number;
  change: number;
  changePct: number;
  currency?: string;
};

const SYMBOL_LABELS: Record<string, string> = {
  "^NDX": "Nasdaq 100",
  "^GSPC": "S&P 500",
  "^DJI": "Dow Jones",
  "^GDAXI": "DAX",
  "EURUSD=X": "EUR/USD",
  "GBPUSD=X": "GBP/USD",
  "USDJPY=X": "USD/JPY",
  "AUDUSD=X": "AUD/USD",
  "USDCAD=X": "USD/CAD",
  "USDCHF=X": "USD/CHF",
  "BTC-USD": "Bitcoin",
  "ETH-USD": "Ethereum",
  "SOL-USD": "Solana",
  "GC=F": "Gold",
  "SI=F": "Silver",
  "CL=F": "Crude Oil",
  "ES=F": "S&P Futures",
  "NQ=F": "Nasdaq Futures",
};

async function fetchOne(symbol: string): Promise<Quote | null> {
  try {
    const res = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=2d`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            chartPreviousClose?: number;
            previousClose?: number;
            currency?: string;
          };
        }>;
      };
    };
    const meta = json.chart?.result?.[0]?.meta;
    if (!meta || typeof meta.regularMarketPrice !== "number") return null;
    const prev = meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice;
    const change = meta.regularMarketPrice - prev;
    const changePct = prev ? (change / prev) * 100 : 0;
    return {
      symbol,
      label: SYMBOL_LABELS[symbol] ?? symbol,
      price: meta.regularMarketPrice,
      change,
      changePct,
      currency: meta.currency,
    };
  } catch {
    return null;
  }
}

export const getMarketQuotes = createServerFn({ method: "GET" })
  .inputValidator((data: { symbols: string[] }) => data)
  .handler(async ({ data }) => {
    const symbols = (data.symbols || []).slice(0, 12);
    const results = await Promise.all(symbols.map(fetchOne));
    setResponseHeaders(
      new Headers({ "Cache-Control": "public, max-age=30, stale-while-revalidate=120" }),
    );
    return { quotes: results.filter((q): q is Quote => q !== null) };
  });
