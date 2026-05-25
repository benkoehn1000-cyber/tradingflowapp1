import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Plus,
  TrendingUp,
  TrendingDown,
  MoreVertical,
  RotateCcw,
  Wallet,
  Sparkles,
  Check,
  Lock,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { UpgradeBanner } from "@/components/UpgradeBanner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: DashboardPage,
});

type Trade = {
  id: string;
  title: string;
  asset: string | null;
  direction: string | null;
  pnl: number | null;
  rr: number | null;
  outcome: string | null;
  traded_at: string;
};

type Range = "1W" | "1M" | "3M" | "ALL";

type Profile = {
  display_name: string | null;
  active_account_id: string | null;
  account_limit: number | null;
};

type Account = {
  id: string;
  name: string;
  starting_balance: number | null;
  currency: string | null;
  reset_at: string | null;
};

const CURRENCY_SYMBOL = (c: string) =>
  c === "USD" ? "$" : c === "GBP" ? "£" : c === "JPY" ? "¥" : c === "CHF" ? "Fr" : "€";

function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [range, setRange] = useState<Range>("1M");
  const [confirmReset, setConfirmReset] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("display_name, active_account_id, account_limit")
        .eq("id", u.user.id)
        .maybeSingle();
      return (data as Profile) ?? null;
    },
  });

  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ["accounts", "me"],
    queryFn: async (): Promise<Account[]> => {
      const { data } = await supabase
        .from("accounts")
        .select("id,name,starting_balance,currency,reset_at")
        .order("created_at", { ascending: true });
      return (data as Account[]) ?? [];
    },
  });

  const activeAccount =
    accounts.find((a) => a.id === profile?.active_account_id) ?? accounts[0] ?? null;
  const accountLimit = Math.max(1, profile?.account_limit ?? 1);
  const accountIndex = activeAccount
    ? accounts.findIndex((a) => a.id === activeAccount.id) + 1
    : 0;

  const hasAccount = !!activeAccount;
  const currency = activeAccount?.currency ?? "EUR";
  const currencySymbol = CURRENCY_SYMBOL(currency);
  const startingBalance = Number(activeAccount?.starting_balance ?? 0);
  const resetAt = activeAccount?.reset_at ? new Date(activeAccount.reset_at).getTime() : 0;

  const { data: allTrades = [] } = useQuery({
    queryKey: ["trades", "all"],
    queryFn: async (): Promise<Trade[]> => {
      const { data } = await supabase
        .from("trades")
        .select("id,title,asset,direction,pnl,rr,outcome,traded_at")
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const trades = useMemo(
    () => allTrades.filter((t) => new Date(t.traded_at).getTime() >= resetAt),
    [allTrades, resetAt],
  );

  const username =
    profile?.display_name?.trim() && profile.display_name.trim().length > 0
      ? profile.display_name.trim()
      : "Trader";

  const switchAccount = async (accountId: string) => {
    if (accountId === activeAccount?.id) return;
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error } = await supabase
      .from("profiles")
      .update({ active_account_id: accountId })
      .eq("id", u.user.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["profile"] });
  };

  const handleReset = async () => {
    if (!activeAccount) return;
    const { error } = await supabase
      .from("accounts")
      .update({ reset_at: new Date().toISOString() })
      .eq("id", activeAccount.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Account reset — your trades are kept.");
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
  };

  const now = Date.now();
  const ms: Record<Range, number> = {
    "1W": 7 * 86400_000,
    "1M": 30 * 86400_000,
    "3M": 90 * 86400_000,
    ALL: Infinity,
  };

  const equity = useMemo(() => {
    let acc = startingBalance;
    const points = trades
      .filter((t) => now - new Date(t.traded_at).getTime() <= ms[range])
      .map((t) => {
        acc += Number(t.pnl) || 0;
        return { date: t.traded_at, value: Number(acc.toFixed(2)) };
      });
    if (points.length === 0) return points;
    // Prepend a baseline point so a single trade still draws a line/area
    const firstTs = new Date(points[0].date).getTime();
    const baseTs = Math.max(resetAt || firstTs - 86_400_000, firstTs - 86_400_000);
    return [{ date: new Date(baseTs).toISOString(), value: Number(startingBalance.toFixed(2)) }, ...points];
  }, [trades, range, startingBalance, resetAt]);

  const totalPnl = trades.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  const balance = startingBalance + totalPnl;
  const wins = trades.filter((t) => t.outcome === "win").length;
  const losses = trades.filter((t) => t.outcome === "loss").length;
  const winrate = trades.length ? (wins / trades.length) * 100 : 0;
  const avgRR = trades.length
    ? trades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / trades.length
    : 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayPnl = trades
    .filter((t) => {
      const d = new Date(t.traded_at);
      d.setHours(0, 0, 0, 0);
      return d.getTime() === today.getTime();
    })
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const weekly = trades
    .filter((t) => now - new Date(t.traded_at).getTime() <= 7 * 86400_000)
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const best = trades.reduce<Trade | null>(
    (a, t) => ((Number(t.pnl) || 0) > (Number(a?.pnl) || -Infinity) ? t : a),
    null,
  );

  const streak = useMemo(() => {
    const sorted = [...trades].reverse();
    if (sorted.length === 0) return { count: 0, kind: "none" as const };
    const kind = sorted[0].outcome;
    if (kind !== "win" && kind !== "loss") return { count: 0, kind: "none" as const };
    let c = 0;
    for (const t of sorted) {
      if (t.outcome === kind) c++;
      else break;
    }
    return { count: c, kind };
  }, [trades]);

  const last7 = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return { day: d, pnl: 0 };
    });
    for (const t of trades) {
      const td = new Date(t.traded_at);
      td.setHours(0, 0, 0, 0);
      const idx = days.findIndex((d) => d.day.getTime() === td.getTime());
      if (idx >= 0) days[idx].pnl += Number(t.pnl) || 0;
    }
    return days;
  }, [trades]);

  const maxAbs = Math.max(1, ...last7.map((d) => Math.abs(d.pnl)));

  const recent = [...trades].slice(-3).reverse();

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  const loaded = !profileLoading && !accountsLoading;
  const atLimit = accounts.length >= accountLimit;

  // No-account state → inline account setup
  if (loaded && !hasAccount) {
    return (
      <AccountSetup
        onDone={() => {
          queryClient.invalidateQueries({ queryKey: ["profile"] });
          queryClient.invalidateQueries({ queryKey: ["accounts"] });
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 pt-12 pb-10 lg:max-w-xl lg:px-8 lg:pt-14">
      {/* Header */}
      <header className="mb-6 flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted-foreground">{greeting},</span>
          <h1 className="w-fit text-[28px] font-bold leading-tight tracking-tight text-success underline decoration-success/30 underline-offset-4">
            {username}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <UpgradeBanner />
          <span className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-bold tabular-nums text-muted-foreground">
            {accountIndex} of {accountLimit}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Account options"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/5 bg-card/60 text-muted-foreground transition active:scale-95 hover:text-foreground"
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Accounts ({accounts.length}/{accountLimit})
            </DropdownMenuLabel>
            {accounts.map((a) => (
              <DropdownMenuItem
                key={a.id}
                onClick={() => switchAccount(a.id)}
                className="flex items-center justify-between gap-2"
              >
                <span className="truncate">{a.name}</span>
                {a.id === activeAccount?.id && <Check className="h-3.5 w-3.5 text-primary" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            {atLimit ? (
              <DropdownMenuItem
                onClick={() => toast.info("Upgrade your plan to add more accounts (up to 5).")}
                className="text-muted-foreground"
              >
                <Lock className="mr-2 h-4 w-4" />
                Upgrade for more accounts
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onClick={() => setCreateOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                Create new account
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => setConfirmReset(true)}
              className="text-destructive focus:text-destructive"
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Reset account
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </header>

      {/* Hero balance card */}
      <div className="relative mb-5">
        <div className="absolute -inset-0.5 rounded-[28px] bg-gradient-to-r from-success/25 via-success/10 to-transparent opacity-40 blur" />
        <section className="relative overflow-hidden rounded-[28px] border border-white/5 bg-card/60 p-5 backdrop-blur-xl">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground shrink-0">
                Account
              </span>
              <span className="truncate text-[12px] font-bold text-foreground">
                {activeAccount?.name}
              </span>
            </div>
            <div
              className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${
                todayPnl >= 0
                  ? "border-success/20 bg-success/10 text-success"
                  : "border-destructive/20 bg-destructive/10 text-destructive"
              }`}
            >
              {todayPnl >= 0 ? "+" : "−"}{currencySymbol}{Math.abs(todayPnl).toFixed(0)} TODAY
            </div>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-light text-muted-foreground">{currencySymbol}</span>
            <span className="text-5xl font-bold tracking-tighter tabular-nums">
              {balance.toLocaleString("en-US", { maximumFractionDigits: 0 })}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Start {currencySymbol}{startingBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })} ·{" "}
            <span className={totalPnl >= 0 ? "text-success" : "text-destructive"}>
              {totalPnl >= 0 ? "+" : "−"}{currencySymbol}{Math.abs(totalPnl).toFixed(0)} P&amp;L
            </span>
          </p>

          {/* Equity chart */}
          <div className="mt-5 h-28">
            {equity.length > 1 ? (
              <ResponsiveContainer>
                <AreaChart data={equity} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="heroLine" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="oklch(0.78 0.18 155)" stopOpacity={1} />
                    </linearGradient>
                    <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0.18} />
                      <stop offset="100%" stopColor="oklch(0.78 0.18 155)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" hide />
                  <YAxis hide domain={["dataMin", "dataMax"]} />
                  <Tooltip
                    cursor={{ stroke: "oklch(1 0 0 / 0.15)", strokeWidth: 1 }}
                    contentStyle={{
                      background: "oklch(0.15 0.008 240 / 0.95)",
                      border: "1px solid oklch(1 0 0 / 0.1)",
                      borderRadius: 10,
                      fontSize: 11,
                      padding: "6px 10px",
                    }}
                    labelFormatter={(d) =>
                      new Date(d as string).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      })
                    }
                    formatter={(v: number) => [`${currencySymbol}${v.toFixed(2)}`, "Equity"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="url(#heroLine)"
                    strokeWidth={3}
                    strokeLinecap="round"
                    fill="url(#heroFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-[12px] text-muted-foreground">
                Add a trade to see your curve.
              </div>
            )}
          </div>

          {/* Range selector */}
          <div className="mt-4 flex justify-between rounded-xl border border-white/5 bg-black/40 p-1">
            {(["1W", "1M", "3M", "ALL"] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className={`flex-1 rounded-lg py-1.5 text-[11px] transition-all ${
                  range === r
                    ? "bg-secondary font-bold text-foreground shadow-sm"
                    : "font-medium text-muted-foreground"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Stats bento grid */}
      <section className="mb-6 grid grid-cols-2 gap-3">
        <StatTile
          dotClass="bg-success"
          label="Win rate"
          value={`${winrate.toFixed(0)}%`}
          sub={`${wins}W · ${losses}L`}
        />
        <StatTile
          dotClass="bg-blue-400"
          label="Avg RR"
          value={avgRR.toFixed(2)}
          sub={`${trades.length} trades`}
        />
        <StatTile
          dotClass="bg-orange-400"
          label="Streak"
          value={`${streak.count}`}
          subClass={
            streak.kind === "win"
              ? "text-orange-400"
              : streak.kind === "loss"
              ? "text-destructive"
              : ""
          }
          sub={
            streak.kind === "win"
              ? "ON FIRE"
              : streak.kind === "loss"
              ? "RESET"
              : "—"
          }
        />
        <StatTile
          dotClass="bg-purple-400"
          label="Best trade"
          value={best ? `+${currencySymbol}${(Number(best.pnl) || 0).toFixed(0)}` : "—"}
          sub={best?.asset ?? "No trades"}
          valueClass={best ? "text-success" : ""}
        />
      </section>

      {/* Last 7 days */}
      <section className="mb-6">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-bold tracking-tight">Last 7 days</h3>
          <span
            className={`text-[12px] font-bold tabular-nums ${
              weekly >= 0 ? "text-success" : "text-destructive"
            }`}
          >
            {weekly >= 0 ? "+" : "−"}{currencySymbol}{Math.abs(weekly).toFixed(2)}
          </span>
        </div>
        <div className="flex h-16 items-end justify-between gap-2 px-1">
          {last7.map((d, i) => {
            const ratio = Math.abs(d.pnl) / maxAbs;
            const h = Math.max(6, Math.round(ratio * 64));
            const isLast = i === last7.length - 1;
            const up = d.pnl >= 0;
            return (
              <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <div
                  className={`w-full rounded-t-sm transition-all ${
                    d.pnl === 0
                      ? "bg-secondary/60"
                      : up
                      ? isLast
                        ? "bg-success/80 shadow-[0_0_12px_oklch(0.78_0.18_155/0.4)]"
                        : "bg-success/40"
                      : "bg-destructive/50"
                  }`}
                  style={{ height: `${h}px` }}
                />
                <span className="text-[9px] font-medium text-muted-foreground">
                  {d.day.toLocaleDateString("en-US", { weekday: "narrow" })}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Recent trades */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[14px] font-bold tracking-tight">Recent trades</h3>
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="flex items-center gap-0.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground hover:text-foreground"
          >
            See all
            <ArrowUpRight className="h-3 w-3" />
          </button>
        </div>

        {recent.length === 0 ? (
          <button
            onClick={() => navigate({ to: "/journal" })}
            className="flex w-full flex-col items-center justify-center rounded-2xl border border-white/5 bg-card/60 py-8 text-center transition active:scale-[0.99]"
          >
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl border border-success/20 bg-success/10 text-success">
              <Plus className="h-5 w-5" />
            </div>
            <p className="text-[13px] font-bold">Log your first trade</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Track P&amp;L, RR & emotion
            </p>
          </button>
        ) : (
          <div className="space-y-2">
            {recent.map((t) => (
              <TradeRow key={t.id} t={t} currencySymbol={currencySymbol} />
            ))}
          </div>
        )}
      </section>

      <AlertDialog open={confirmReset} onOpenChange={setConfirmReset}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset account?</AlertDialogTitle>
            <AlertDialogDescription>
              Balance and stats for "{activeAccount?.name}" reset to zero. Your trades stay in your journal — only the dashboard starts fresh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReset}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md p-0">
          <AccountSetup
            embedded
            onDone={() => {
              setCreateOpen(false);
              queryClient.invalidateQueries({ queryKey: ["profile"] });
              queryClient.invalidateQueries({ queryKey: ["accounts"] });
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatTile({
  dotClass,
  label,
  value,
  sub,
  valueClass = "",
  subClass = "text-muted-foreground",
}: {
  dotClass: string;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  subClass?: string;
}) {
  return (
    <div className="rounded-2xl border border-white/5 bg-card/40 p-4">
      <div className="mb-2 flex items-center gap-2">
        <div className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <div className={`text-[22px] font-bold tabular-nums leading-tight tracking-tight ${valueClass}`}>
        {value}
      </div>
      <div className={`mt-1 text-[10px] font-medium ${subClass}`}>{sub}</div>
    </div>
  );
}

function TradeRow({ t, currencySymbol }: { t: Trade; currencySymbol: string }) {
  const pnl = Number(t.pnl) || 0;
  const up = pnl >= 0;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-card/60 p-3.5">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
          up
            ? "border-success/20 bg-success/10 text-success"
            : "border-destructive/20 bg-destructive/10 text-destructive"
        }`}
      >
        {up ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-bold leading-tight">{t.title}</p>
        <p className="mt-0.5 truncate text-[10px] text-muted-foreground">
          {(t.asset ?? "—").toUpperCase()} · {(t.direction ?? "—").toUpperCase()}
          {t.rr ? ` · ${Number(t.rr).toFixed(2)}R` : ""}
        </p>
      </div>
      <p
        className={`shrink-0 text-[14px] font-bold tabular-nums ${
          up ? "text-success" : "text-destructive"
        }`}
      >
        {up ? "+" : "−"}{currencySymbol}{Math.abs(pnl).toFixed(0)}
      </p>
    </div>
  );
}

const CURRENCIES = [
  { code: "EUR", symbol: "€" },
  { code: "USD", symbol: "$" },
  { code: "GBP", symbol: "£" },
  { code: "CHF", symbol: "Fr" },
  { code: "JPY", symbol: "¥" },
];

function AccountSetup({ onDone, embedded = false }: { onDone: () => void; embedded?: boolean }) {
  const [name, setName] = useState("");
  const [balance, setBalance] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [saving, setSaving] = useState(false);

  const canSave = name.trim().length >= 2 && Number(balance) > 0 && !!currency;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not authenticated");

      const { data: inserted, error: insertErr } = await supabase
        .from("accounts")
        .insert({
          user_id: u.user.id,
          name: name.trim(),
          starting_balance: Number(balance),
          currency,
        })
        .select("id")
        .single();
      if (insertErr) throw insertErr;

      const { error: updErr } = await supabase
        .from("profiles")
        .update({ active_account_id: inserted.id })
        .eq("id", u.user.id);
      if (updErr) throw updErr;

      toast.success("Account created");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={embedded ? "px-5 py-6" : "mx-auto max-w-md px-5 pt-14 pb-10"}>
      <div className="mb-7 flex flex-col items-center text-center">
        <div className="relative mb-5">
          <div className="absolute inset-0 rounded-full bg-primary/30 blur-2xl" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-card/80 backdrop-blur-xl">
            <Wallet className="h-7 w-7 text-primary" />
          </div>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">Create your account</h1>
        <p className="mt-2 text-sm text-muted-foreground">Just the basics — your past trades stay safe.</p>
      </div>

      <div className="space-y-5">
        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Account name</label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Main FTMO"
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm outline-none transition focus:border-primary/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Starting balance</label>
          <input
            value={balance}
            onChange={(e) => setBalance(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder="10000"
            inputMode="decimal"
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm tabular-nums outline-none transition focus:border-primary/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">Currency</label>
          <div className="grid grid-cols-5 gap-2">
            {CURRENCIES.map((c) => (
              <button
                key={c.code}
                onClick={() => setCurrency(c.code)}
                className={`rounded-xl border px-2 py-2.5 text-sm font-semibold transition active:scale-95 ${
                  currency === c.code
                    ? "border-primary/60 bg-primary/15 text-foreground"
                    : "border-white/10 bg-card/60 text-muted-foreground"
                }`}
              >
                {c.code}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={save}
          disabled={!canSave || saving}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground glow transition active:scale-[0.98] disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {saving ? "Saving…" : "Create account"}
        </button>
      </div>
    </div>
  );
}
