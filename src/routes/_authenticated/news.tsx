import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Flame, Snowflake, TrendingUp, TrendingDown } from "lucide-react";

export const Route = createFileRoute("/_authenticated/news")({ component: NewsPage });

const CATS = ["Alle", "Forex", "Crypto", "Stocks", "Gold", "Economy"] as const;

type News = { cat: string; title: string; src: string; time: string; change: number };

const ITEMS: News[] = [
  { cat: "Crypto", title: "Bitcoin durchbricht $98k — Volumen explodiert", src: "CoinDesk", time: "vor 12 Min", change: 4.2 },
  { cat: "Forex", title: "EUR/USD fällt nach EZB-Statement", src: "Bloomberg", time: "vor 28 Min", change: -0.8 },
  { cat: "Stocks", title: "Nasdaq erreicht neues All-Time-High", src: "Reuters", time: "vor 1 Std", change: 1.9 },
  { cat: "Gold", title: "Gold konsolidiert bei $2680 — Ausbruch erwartet", src: "Kitco", time: "vor 2 Std", change: 0.3 },
  { cat: "Economy", title: "Fed signalisiert weitere Zinssenkung im Q1", src: "WSJ", time: "vor 3 Std", change: 0 },
  { cat: "Crypto", title: "Ethereum ETF-Zuflüsse auf Wochen-Hoch", src: "TheBlock", time: "vor 4 Std", change: 2.1 },
];

function NewsPage() {
  const [cat, setCat] = useState<string>("Alle");
  const filtered = cat === "Alle" ? ITEMS : ITEMS.filter((i) => i.cat === cat);
  const fearGreed = 72;

  return (
    <div className="px-5 pt-14">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">News</h1>
      </div>

      <div className="glass mb-5 rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Fear & Greed</p>
            <p className="mt-1 text-3xl font-bold text-gradient">{fearGreed}</p>
            <p className="text-xs text-muted-foreground">Greed</p>
          </div>
          <div className="relative flex h-20 w-20 items-center justify-center">
            <svg className="absolute inset-0 -rotate-90" viewBox="0 0 36 36">
              <path d="M18 2.0845 a15.9 15.9 0 0 1 0 31.8 a15.9 15.9 0 0 1 0-31.8" fill="none" stroke="oklch(0.22 0.01 240)" strokeWidth="3" />
              <path d="M18 2.0845 a15.9 15.9 0 0 1 0 31.8 a15.9 15.9 0 0 1 0-31.8" fill="none" stroke="oklch(0.82 0.16 175)" strokeWidth="3" strokeDasharray={`${fearGreed}, 100`} strokeLinecap="round" />
            </svg>
            <Flame className="h-7 w-7 text-primary" />
          </div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[10px]">
          <Heat label="BTC" val={+4.2} />
          <Heat label="ETH" val={+2.1} />
          <Heat label="SOL" val={-1.3} />
          <Heat label="NDX" val={+1.9} />
          <Heat label="SPX" val={+0.7} />
          <Heat label="DXY" val={-0.2} />
        </div>
      </div>

      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 scrollbar-hide">
        {CATS.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`flex-shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
              cat === c ? "bg-primary text-primary-foreground" : "glass text-muted-foreground"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.map((n, i) => (
          <article key={i} className="glass rounded-3xl p-4">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-muted-foreground">
              <span className="text-primary">{n.cat}</span>
              <span>{n.time}</span>
            </div>
            <h3 className="mt-2 text-sm font-semibold leading-snug">{n.title}</h3>
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-muted-foreground">{n.src}</span>
              {n.change !== 0 && (
                <span className={`flex items-center gap-1 font-semibold ${n.change > 0 ? "text-success" : "text-destructive"}`}>
                  {n.change > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                  {n.change > 0 ? "+" : ""}{n.change}%
                </span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function Heat({ label, val }: { label: string; val: number }) {
  const positive = val >= 0;
  return (
    <div className={`rounded-xl p-2 ${positive ? "bg-success/10" : "bg-destructive/10"}`}>
      <p className="font-semibold text-foreground">{label}</p>
      <p className={positive ? "text-success" : "text-destructive"}>{val > 0 ? "+" : ""}{val}%</p>
    </div>
  );
}
