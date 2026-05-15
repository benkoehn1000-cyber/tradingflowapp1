import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Flame, TrendingUp, TrendingDown, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/news")({ component: NewsPage });

type News = { cat: string; title: string; src: string; time: string; change: number };

// Erweiterter News-Pool — pro Markt mehrere Headlines
const POOL: News[] = [
  // Crypto
  { cat: "Crypto", title: "Bitcoin durchbricht $98k — Volumen explodiert", src: "CoinDesk", time: "vor 12 Min", change: 4.2 },
  { cat: "Crypto", title: "Ethereum ETF-Zuflüsse auf Wochen-Hoch", src: "TheBlock", time: "vor 4 Std", change: 2.1 },
  { cat: "Crypto", title: "Solana erreicht neues Quartals-Hoch", src: "Decrypt", time: "vor 5 Std", change: 3.4 },
  // Forex
  { cat: "Forex", title: "EUR/USD fällt nach EZB-Statement", src: "Bloomberg", time: "vor 28 Min", change: -0.8 },
  { cat: "Forex", title: "GBP/JPY mit starkem Ausbruch — BoJ im Fokus", src: "Reuters", time: "vor 1 Std", change: 1.2 },
  { cat: "Forex", title: "USD/CHF testet Jahres-Tief", src: "FX Street", time: "vor 3 Std", change: -0.5 },
  // Aktien
  { cat: "Aktien", title: "Nasdaq erreicht neues All-Time-High", src: "Reuters", time: "vor 1 Std", change: 1.9 },
  { cat: "Aktien", title: "NVIDIA mit überraschend starken Earnings", src: "CNBC", time: "vor 2 Std", change: 5.7 },
  { cat: "Aktien", title: "Apple stellt neue AI-Strategie vor", src: "Bloomberg", time: "vor 6 Std", change: 1.4 },
  // Indizes
  { cat: "Indizes", title: "S&P 500 schließt erneut im Plus", src: "WSJ", time: "vor 45 Min", change: 0.9 },
  { cat: "Indizes", title: "DAX überspringt die 20.000er Marke", src: "Handelsblatt", time: "vor 1 Std", change: 1.1 },
  // Futures
  { cat: "Futures", title: "NQ-Futures rallye nach CPI-Daten", src: "CME Group", time: "vor 22 Min", change: 1.8 },
  { cat: "Futures", title: "ES-Futures setzen Aufwärtstrend fort", src: "Barchart", time: "vor 1 Std", change: 0.6 },
  { cat: "Futures", title: "Crude Oil Futures springen nach OPEC+ Meeting", src: "Reuters", time: "vor 3 Std", change: 2.9 },
  { cat: "Futures", title: "Gold-Futures testen Widerstand bei $2700", src: "Kitco", time: "vor 4 Std", change: 0.4 },
  // Optionen
  { cat: "Optionen", title: "Ungewöhnliche Call-Aktivität in TSLA", src: "Unusual Whales", time: "vor 35 Min", change: 3.1 },
  { cat: "Optionen", title: "VIX fällt unter 14 — niedrige Volatilität", src: "CBOE", time: "vor 2 Std", change: -2.4 },
  // Rohstoffe
  { cat: "Rohstoffe", title: "Gold konsolidiert bei $2680 — Ausbruch erwartet", src: "Kitco", time: "vor 2 Std", change: 0.3 },
  { cat: "Rohstoffe", title: "Silber überspringt $32-Marke", src: "Kitco", time: "vor 5 Std", change: 1.6 },
  // Economy (immer relevant)
  { cat: "Economy", title: "Fed signalisiert weitere Zinssenkung im Q1", src: "WSJ", time: "vor 3 Std", change: 0 },
  { cat: "Economy", title: "US-Arbeitsmarktdaten besser als erwartet", src: "Bloomberg", time: "vor 6 Std", change: 0 },
];

function NewsPage() {
  const [userMarkets, setUserMarkets] = useState<string[]>([]);
  const [cat, setCat] = useState<string>("Für dich");
  const fearGreed = 72;

  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { data } = await supabase
        .from("profiles")
        .select("onboarding_data")
        .eq("id", u.user.id)
        .maybeSingle();
      const raw = (data?.onboarding_data as { markets?: string[] } | null)?.markets ?? [];
      setUserMarkets(raw);
    })();
  }, []);

  // Kategorien dynamisch: "Für dich" zuerst, dann user-Märkte, dann Rest
  const cats = useMemo(() => {
    const allCats = Array.from(new Set(POOL.map((p) => p.cat)));
    const userOrdered = userMarkets.filter((m) => allCats.includes(m));
    const rest = allCats.filter((c) => !userOrdered.includes(c));
    return ["Für dich", ...userOrdered, ...rest, "Economy"].filter(
      (c, i, arr) => arr.indexOf(c) === i,
    );
  }, [userMarkets]);

  const filtered = useMemo(() => {
    if (cat === "Für dich") {
      if (userMarkets.length === 0) return POOL;
      // Nur News aus den gewählten Märkten + Economy als Kontext
      return POOL.filter((n) => userMarkets.includes(n.cat) || n.cat === "Economy");
    }
    return POOL.filter((n) => n.cat === cat);
  }, [cat, userMarkets]);

  // Heatmap dynamisch — passend zum User
  const heat = useMemo(() => {
    const map: Record<string, { label: string; val: number }[]> = {
      Crypto: [{ label: "BTC", val: 4.2 }, { label: "ETH", val: 2.1 }, { label: "SOL", val: -1.3 }],
      Forex: [{ label: "EUR/USD", val: -0.8 }, { label: "GBP/JPY", val: 1.2 }, { label: "DXY", val: -0.2 }],
      Aktien: [{ label: "NVDA", val: 5.7 }, { label: "AAPL", val: 1.4 }, { label: "TSLA", val: 3.1 }],
      Indizes: [{ label: "NDX", val: 1.9 }, { label: "SPX", val: 0.9 }, { label: "DAX", val: 1.1 }],
      Futures: [{ label: "NQ", val: 1.8 }, { label: "ES", val: 0.6 }, { label: "CL", val: 2.9 }],
      Optionen: [{ label: "VIX", val: -2.4 }, { label: "SPY", val: 0.7 }, { label: "QQQ", val: 1.9 }],
      Rohstoffe: [{ label: "GOLD", val: 0.3 }, { label: "SILVER", val: 1.6 }, { label: "OIL", val: 2.9 }],
    };
    const picks: { label: string; val: number }[] = [];
    const markets = userMarkets.length ? userMarkets : ["Crypto", "Indizes"];
    markets.forEach((m) => {
      (map[m] ?? []).forEach((x) => {
        if (!picks.find((p) => p.label === x.label) && picks.length < 6) picks.push(x);
      });
    });
    while (picks.length < 6) {
      const fb = [{ label: "DXY", val: -0.2 }, { label: "SPX", val: 0.9 }];
      const next = fb.find((x) => !picks.find((p) => p.label === x.label));
      if (!next) break;
      picks.push(next);
    }
    return picks.slice(0, 6);
  }, [userMarkets]);

  return (
    <div className="px-5 pt-14">
      <div className="mb-6">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Market</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">News</h1>
        {userMarkets.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Sparkles className="h-3 w-3 text-primary" />
            Angepasst auf {userMarkets.join(" · ")}
          </p>
        )}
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
          {heat.map((h) => (
            <Heat key={h.label} label={h.label} val={h.val} />
          ))}
        </div>
      </div>

      <div className="-mx-5 mb-4 flex gap-2 overflow-x-auto px-5 scrollbar-hide">
        {cats.map((c) => (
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
        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-muted-foreground">Keine News in dieser Kategorie.</p>
        )}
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
