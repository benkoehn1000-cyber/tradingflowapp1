import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Area,
  AreaChart,
  ReferenceLine,
  
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Plus,
  MoreVertical,
  RotateCcw,
  Wallet,
  Sparkles,
  Check,
  Crown,
  Loader2,
  Apple,
  Settings2,
  Pencil,
  Trash2,
  Banknote,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { COUNTRIES } from "@/i18n/countries";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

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
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Trading Flow | Dashboard" },
      { name: "description", content: "Track your trading performance, account balance and trading streaks in Trading Flow." },
      { property: "og:title", content: "Trading Flow | Dashboard" },
      { property: "og:description", content: "Track your trading performance, account balance and trading streaks in Trading Flow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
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

/** Payouts / balance removals: no asset, no direction, no outcome — but an amount. */
function isBalanceAdjustment(t: Trade) {
  return !t.asset && !t.direction && t.outcome == null && t.pnl != null;
}

/**
 * Outcome of a trade. Older / AI-imported trades can miss `outcome` even though
 * they have a P&L — derive it from the P&L so stats and the chart include them.
 */
function effectiveOutcome(t: Trade): "win" | "loss" | "breakeven" | null {
  if (t.outcome === "win" || t.outcome === "loss" || t.outcome === "breakeven") return t.outcome;
  if (isBalanceAdjustment(t)) return null;
  if (t.pnl == null) return null;
  const pnl = Number(t.pnl) || 0;
  return pnl > 0 ? "win" : pnl < 0 ? "loss" : "breakeven";
}


type Range = "1W" | "1M" | "1Y" | "ALL";

type Profile = {
  display_name: string | null;
  active_account_id: string | null;
  account_limit: number | null;
  username: string | null;
  birthdate: string | null;
  country: string | null;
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
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState<Range>(() => {
    if (typeof window === "undefined") return "1M";
    const saved = window.localStorage.getItem("tj_dashboard_range");
    return saved === "1W" || saved === "1M" || saved === "1Y" || saved === "ALL" ? saved : "1M";
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetDeleteTrades, setResetDeleteTrades] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [unlockLoading, setUnlockLoading] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [deleteAccountId, setDeleteAccountId] = useState<string | null>(null);
  const [confirmDeleteJournal, setConfirmDeleteJournal] = useState(false);
  const [changeBalanceOpen, setChangeBalanceOpen] = useState(false);
  const [changeBalanceValue, setChangeBalanceValue] = useState("");
  const [removeBalanceOpen, setRemoveBalanceOpen] = useState(false);
  const [removeBalanceValue, setRemoveBalanceValue] = useState("");
  const [removeBalanceReason, setRemoveBalanceReason] = useState("");
  const [busy, setBusy] = useState(false);
  const { isPro } = useSubscription();

  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return null;
      const { data } = await supabase
        .from("profiles")
        .select("display_name, active_account_id, account_limit, username, birthdate, country")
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

  const accountDataReady = !profileLoading && !accountsLoading;
  const activeAccount = accountDataReady
    ? accounts.find((a) => a.id === profile?.active_account_id) ?? accounts[0] ?? null
    : null;
  // Hard cap: everyone can have at most 5 accounts, no paid unlock.
  const accountLimit = 5;

  const hasAccount = !!activeAccount;
  const currency = activeAccount?.currency ?? "EUR";
  const currencySymbol = CURRENCY_SYMBOL(currency);
  const startingBalance = Number(activeAccount?.starting_balance ?? 0);
  const resetAt = activeAccount?.reset_at ? new Date(activeAccount.reset_at).getTime() : 0;

  const {
    data: allTrades = [],
    isFetching: tradesFetching,
    isSuccess: tradesLoaded,
  } = useQuery({
    queryKey: ["trades", "dashboard", activeAccount?.id ?? "none"],
    enabled: !!activeAccount?.id,
    queryFn: async (): Promise<Trade[]> => {
      const accountId = activeAccount?.id;
      if (!accountId) return [];
      const { data } = await supabase
        .from("trades")
        .select("id,title,asset,direction,pnl,rr,outcome,traded_at")
        .eq("account_id", accountId)
        .order("traded_at", { ascending: true });
      return (data as Trade[]) ?? [];
    },
  });

  const trades = useMemo(
    () =>
      allTrades
        .filter((t) => new Date(t.traded_at).getTime() >= resetAt)
        .slice()
        .sort((a, b) => new Date(a.traded_at).getTime() - new Date(b.traded_at).getTime()),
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
    // Quick reload so every page (journal, dashboard) re-reads with the new account
    window.location.reload();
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
    if (resetDeleteTrades) {
      const { error: delError } = await supabase
        .from("trades")
        .delete()
        .eq("account_id", activeAccount.id);
      if (delError) {
        toast.error(delError.message);
        return;
      }
      toast.success(t("dashboard.resetDoneDeleted", "Account reset — journal trades deleted."));
    } else {
      toast.success(t("dashboard.resetDoneKept", "Account reset — your trades are kept."));
    }
    setResetDeleteTrades(false);
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["trades"] });
  };

  const handleChangeStartingBalance = async () => {
    if (!activeAccount) return;
    const v = Number(changeBalanceValue.replace(",", "."));
    if (!isFinite(v) || v < 0) {
      toast.error("Enter a valid amount");
      return;
    }
    setBusy(true);
    const { error } = await supabase
      .from("accounts")
      .update({ starting_balance: v })
      .eq("id", activeAccount.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Starting balance updated");
    setChangeBalanceOpen(false);
    setChangeBalanceValue("");
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
  };

  const handleRemoveBalance = async () => {
    if (!activeAccount) return;
    const v = Number(removeBalanceValue.replace(",", "."));
    if (!isFinite(v) || v <= 0) {
      toast.error("Enter a valid amount");
      return;
    }
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    setBusy(true);
    const { error } = await supabase.from("trades").insert({
      user_id: u.user.id,
      account_id: activeAccount.id,
      title: removeBalanceReason.trim() || "Payout",
      pnl: -Math.abs(v),
      traded_at: new Date().toISOString(),
    });
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`Removed ${currencySymbol}${Math.abs(v).toFixed(0)} from balance`);
    setRemoveBalanceOpen(false);
    setRemoveBalanceValue("");
    setRemoveBalanceReason("");
    queryClient.invalidateQueries({ queryKey: ["trades"] });
  };

  // Calendar periods reset independently: Monday, first day of the month, and January 1st.
  const periodStart = useMemo(() => {
    const d = new Date();
    if (range === "ALL") return -Infinity;
    if (range === "1W") {
      const day = (d.getDay() + 6) % 7; // Monday = 0
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
      return start.getTime();
    }
    if (range === "1M") return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    return new Date(d.getFullYear(), 0, 1).getTime();
  }, [range]);

  const periodTrades = useMemo(() => {
    const now = Date.now();
    return trades.filter((trade) => {
      const tradedAt = new Date(trade.traded_at).getTime();
      const isRecordedTrade = effectiveOutcome(trade) != null;

      // Balance adjustments (payouts) affect the equity curve but are not trades.
      return (
        (isRecordedTrade || isBalanceAdjustment(trade)) &&
        Number.isFinite(tradedAt) &&
        tradedAt >= periodStart &&
        tradedAt <= now
      );
    });
  }, [periodStart, trades]);

  const equity = useMemo(() => {
    // Everything before the period start collapses into the opening balance
    let acc = startingBalance;
    for (const t of trades) {
      if (new Date(t.traded_at).getTime() < periodStart) {
        acc += Number(t.pnl) || 0;
      }
    }
    const openingBalance = acc;
    const points = periodTrades.map((t) => {
      acc += Number(t.pnl) || 0;
      return { date: t.traded_at, value: Number(acc.toFixed(2)) };
    });
    if (points.length === 0) return points;
    const firstTs = new Date(points[0].date).getTime();
    const baseTs = Math.max(
      Number.isFinite(periodStart) ? periodStart : firstTs - 86_400_000,
      resetAt || firstTs - 86_400_000,
      firstTs - 86_400_000,
    );
    return [
      { date: new Date(Math.min(baseTs, firstTs)).toISOString(), value: Number(openingBalance.toFixed(2)) },
      ...points,
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trades, startingBalance, resetAt, periodStart, periodTrades]);


  const validTrades = useMemo(
    () => trades.filter((t) => effectiveOutcome(t) === "win" || effectiveOutcome(t) === "loss"),
    [trades],
  );


  const totalPnl = trades.reduce((a, t) => a + (Number(t.pnl) || 0), 0);
  const balance = startingBalance + totalPnl;

  // Count-up animation for the hero balance, synced with the chart reveal.
  const [revealTick, setRevealTick] = useState(0);
  const [countUp, setCountUp] = useState<number | null>(null);
  const handleChartReveal = useCallback(() => setRevealTick((n) => n + 1), []);

  useEffect(() => {
    if (revealTick === 0) return;
    const target = balance;
    const duration = 950;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setCountUp(target * eased);
      if (p < 1) raf = requestAnimationFrame(step);
      else setCountUp(null);
    };
    setCountUp(0);
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealTick]);

  const displayBalance = countUp === null ? balance : countUp;

  const wins = validTrades.filter((t) => effectiveOutcome(t) === "win").length;
  const losses = validTrades.filter((t) => effectiveOutcome(t) === "loss").length;

  const winrate = validTrades.length ? (wins / validTrades.length) * 100 : 0;
  const avgRR = validTrades.length
    ? validTrades.reduce((a, t) => a + (Number(t.rr) || 0), 0) / validTrades.length
    : 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayPnl = trades
    .filter((t) => {
      if (isBalanceAdjustment(t)) return false;
      const d = new Date(t.traded_at);
      d.setHours(0, 0, 0, 0);
      return d.getTime() === today.getTime();
    })
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const weekStart = (() => {
    const d = new Date();
    const day = (d.getDay() + 6) % 7;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
  })();
  const weekly = trades
    .filter((t) => !isBalanceAdjustment(t) && new Date(t.traded_at).getTime() >= weekStart)
    .reduce((a, t) => a + (Number(t.pnl) || 0), 0);

  const bestPositive = validTrades.reduce<Trade | null>(
    (a, t) => ((Number(t.pnl) || 0) > 0 && (Number(t.pnl) || 0) > (Number(a?.pnl) || 0) ? t : a),
    null,
  );
  const worstNegative = validTrades.reduce<Trade | null>(
    (a, t) =>
      (Number(t.pnl) || 0) < 0 && (Number(t.pnl) || 0) < (a ? Number(a.pnl) || 0 : 0) ? t : a,
    null,
  );

  const streak = useMemo(() => {
    if (trades.length === 0) return { count: 0, kind: "none" as const };
    const days = new Set<number>();
    for (const t of trades) {
      const d = new Date(t.traded_at);
      d.setHours(0, 0, 0, 0);
      days.add(d.getTime());
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today.getTime() - 86400_000);

    const hasToday = days.has(today.getTime());
    const hasYesterday = days.has(yesterday.getTime());

    // Is the streak alive?
    let alive = false;
    if (hasToday || hasYesterday) {
      alive = true;
    } else {
      const dow = today.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
      if (dow === 1) {
        // Monday: check Friday (weekend bridge)
        const friday = new Date(today.getTime() - 3 * 86400_000);
        if (days.has(friday.getTime())) alive = true;
      } else if (dow === 6) {
        // Saturday: check Friday
        const friday = new Date(today.getTime() - 86400_000);
        if (days.has(friday.getTime())) alive = true;
      } else if (dow === 0) {
        // Sunday: check Saturday or Friday
        const saturday = new Date(today.getTime() - 86400_000);
        const friday = new Date(today.getTime() - 2 * 86400_000);
        if (days.has(saturday.getTime()) || days.has(friday.getTime())) alive = true;
      }
    }

    if (!alive) return { count: 0, kind: "none" as const };

    // Count backwards from the most recent active day
    let cursor = hasToday ? today.getTime() : yesterday.getTime();
    if (!hasToday && !hasYesterday) {
      // Weekend bridge: find the most recent day with a trade
      let test = new Date(today.getTime() - 86400_000);
      while (!days.has(test.getTime())) {
        test = new Date(test.getTime() - 86400_000);
      }
      cursor = test.getTime();
    }

    let c = 0;
    while (true) {
      const date = new Date(cursor);
      date.setHours(0, 0, 0, 0);
      const dow = date.getDay();
      const isWeekend = dow === 0 || dow === 6;

      if (days.has(date.getTime())) {
        c++;
      } else if (!isWeekend) {
        break;
      }

      cursor -= 86400_000;
    }

    return { count: c, kind: "active" as const };
  }, [trades]);

  // Consecutive winning trades, counted backwards from the most recent trade.
  const winStreak = useMemo(() => {
    const sorted = [...validTrades].sort(
      (a, b) => new Date(b.traded_at).getTime() - new Date(a.traded_at).getTime(),
    );
    let c = 0;
    for (const t of sorted) {
      const pnl = Number(t.pnl) || 0;
      if (pnl > 0) c++;
      else if (pnl < 0) break;
    }
    return c;
  }, [validTrades]);

  const [barPeriod, setBarPeriod] = useState<"week" | "month" | "year">("week");

  const bars = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (barPeriod === "week") {
      const day = (today.getDay() + 6) % 7; // Monday = 0
      const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - day);
      const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        d.setHours(0, 0, 0, 0);
        return {
          key: d.getTime(),
          label: d.toLocaleDateString(i18n.language, { weekday: "narrow" }),
          pnl: 0,
        };
      });
      for (const t of trades) {
        if (isBalanceAdjustment(t)) continue;
        const td = new Date(t.traded_at);
        td.setHours(0, 0, 0, 0);
        const idx = days.findIndex((d) => d.key === td.getTime());
        if (idx >= 0) days[idx].pnl += Number(t.pnl) || 0;
      }
      return days;
    }
    if (barPeriod === "month") {
      const year = today.getFullYear();
      const month = today.getMonth();
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const weeksCount = Math.ceil(daysInMonth / 7);
      const weeks = Array.from({ length: weeksCount }, (_, i) => ({
        key: i,
        label: t("dashboard.weekShort", { n: i + 1 }),
        startDay: i * 7 + 1,
        endDay: Math.min((i + 1) * 7, daysInMonth),
        pnl: 0,
      }));
      for (const t of trades) {
        if (isBalanceAdjustment(t)) continue;
        const td = new Date(t.traded_at);
        if (td.getFullYear() !== year || td.getMonth() !== month) continue;
        const day = td.getDate();
        const idx = weeks.findIndex((w) => day >= w.startDay && day <= w.endDay);
        if (idx >= 0) weeks[idx].pnl += Number(t.pnl) || 0;
      }
      return weeks;
    }
    // year
    const thisYear = today.getFullYear();
    const months = Array.from({ length: 12 }, (_, i) => ({
      key: i,
      label: new Date(thisYear, i, 1).toLocaleDateString(i18n.language, { month: "narrow" }),
      pnl: 0,
    }));
    for (const t of trades) {
      if (isBalanceAdjustment(t)) continue;
      const td = new Date(t.traded_at);
      if (td.getFullYear() === thisYear) months[td.getMonth()].pnl += Number(t.pnl) || 0;
    }
    return months;
  }, [trades, barPeriod, i18n.language]);

  const maxAbs = Math.max(1, ...bars.map((d) => Math.abs(d.pnl)));

  const greeting = (() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 18) return "Good afternoon";
    return "Good evening";
  })();

  const loaded = !profileLoading && !accountsLoading;
  const atLimit = accounts.length >= accountLimit;
  // Welcome popup removed — username & country are collected during onboarding.

  // No-account state → popup over a blurred backdrop
  if (loaded && !hasAccount) {
    return (
      <div className="relative min-h-screen">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-72 w-72 rounded-full bg-success/10 blur-3xl" />
        </div>
        <Dialog open>
          <DialogContent
            className="w-full max-w-md overflow-hidden rounded-3xl border-white/10 bg-card p-0 [&>button]:hidden"
            onPointerDownOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
          >
            <AccountSetup
              embedded
              onDone={() => {
                queryClient.invalidateQueries({ queryKey: ["profile"] });
                queryClient.invalidateQueries({ queryKey: ["accounts"] });
              }}
            />
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 pt-12 pb-10 lg:max-w-xl lg:px-8 lg:pt-14">
      {/* Header */}
      <header className="mb-6 flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-muted-foreground">{greeting},</span>
          <div className="flex items-center gap-2">
            <h1 className="w-fit text-[28px] font-bold leading-tight tracking-tight text-success underline decoration-success/30 underline-offset-4">
              {username}
            </h1>
            {isPro && (
              <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/15">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 fill-amber-400 text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.55)]"
                  aria-hidden="true"
                >
                  <path d="M12 2l2.5 5 5.5-2-2 9H6l-2-9 5.5 2L12 2zm-7 12h14v3H5v-3z" />
                </svg>
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                aria-label="Switch account"
                className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-foreground transition active:scale-95 hover:bg-white/10"
              >
                <span className="max-w-[80px] truncate">{activeAccount?.name ?? "Account"}</span>
                <span className="tabular-nums text-muted-foreground">{accounts.length}/5</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Switch account ({accounts.length}/5)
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
              <DropdownMenuItem
                onClick={() =>
                  atLimit
                    ? toast.error("Maximum of 5 accounts reached", {
                        description: "Delete an account to add a new one.",
                      })
                    : setCreateOpen(true)
                }
              >
                <Plus className="mr-2 h-4 w-4" />
                Create new account
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setManageOpen(true);
                }}
              >
                <Settings2 className="mr-2 h-4 w-4" />
                Manage accounts
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setChangeBalanceValue(String(startingBalance || ""));
                  setChangeBalanceOpen(true);
                }}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Change starting balance
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={(e) => {
                  e.preventDefault();
                  setRemoveBalanceValue("");
                  setRemoveBalanceOpen(true);
                }}
              >
                <Banknote className="mr-2 h-4 w-4" />
                Remove balance (payout)
              </DropdownMenuItem>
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
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRemoveBalanceValue("");
                  setRemoveBalanceReason("");
                  setRemoveBalanceOpen(true);
                }}
                className="flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-orange-500 transition active:scale-95"
              >
                <Banknote className="h-3 w-3" />
                Remove
              </button>
              <div
                className={`rounded-full border px-2 py-1 text-[10px] font-bold ${
                  todayPnl === 0
                    ? "border-white/10 bg-white/5 text-muted-foreground"
                    : todayPnl > 0
                      ? "border-success/20 bg-success/10 text-success"
                      : "border-destructive/20 bg-destructive/10 text-destructive"
                }`}
              >
                {todayPnl === 0 ? "" : todayPnl > 0 ? "+" : "−"}
                {currencySymbol}
                {Math.abs(todayPnl).toFixed(0)} TODAY
              </div>
            </div>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="text-2xl font-light text-muted-foreground">{currencySymbol}</span>
            <span className="text-5xl font-bold tracking-tighter tabular-nums">
              {displayBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Start {currencySymbol}
            {startingBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })} ·{" "}
            <span className={totalPnl >= 0 ? "text-success" : "text-destructive"}>
              {totalPnl >= 0 ? "+" : "−"}
              {currencySymbol}
              {Math.abs(totalPnl).toFixed(0)} P&amp;L
            </span>
          </p>

          {/* Equity chart */}
          <EquityChart
            key={`${activeAccount?.id ?? "account"}-${range}`}
            equity={equity}
            tradeCount={periodTrades.length}
            startingBalance={equity[0]?.value ?? startingBalance}
            currencySymbol={currencySymbol}
            emptyLabel={
              range === "1W"
                ? t("dashboard.noTradesThisWeek")
                : range === "1M"
                  ? t("dashboard.noTradesThisMonth")
                  : range === "1Y"
                    ? t("dashboard.noTradesThisYear")
                  : t("dashboard.noTradesInPeriod")
            }
            addTradeLabel={t("journal.newTrade")}
            onAddTrade={() => navigate({ to: "/journal/new" })}
            dataReady={accountDataReady && !!activeAccount && tradesLoaded && !tradesFetching}
            dataKey={`${activeAccount?.id ?? "none"}-${range}-${equity.map((point) => `${point.date}:${point.value}`).join("|")}`}
            onReveal={handleChartReveal}
          />



          {/* Range selector */}
          <div className="mt-4 flex justify-between rounded-xl border border-white/5 bg-black/40 p-1">
            {(["1W", "1M", "1Y", "ALL"] as Range[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRange(r);
                  try {
                    window.localStorage.setItem("tj_dashboard_range", r);
                  } catch {}
                }}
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
          sub={`${validTrades.length} trades`}
        />
        <SwipeTile
          slides={[
            {
              key: "win",
              dotClass: "bg-success",
              label: "Winning streak",
              value: `${winStreak}`,
              sub: winStreak > 0 ? (winStreak === 1 ? "1 WIN" : `${winStreak} WINS`) : "—",
              tileClass: winStreak > 0 ? "border-success/60 bg-card/40" : "border-white/5 bg-card/40",
            },
            {
              key: "app",
              dotClass: "bg-orange-400",
              label: "App streak",
              value: `${streak.count}`,
              sub:
                streak.kind === "active"
                  ? streak.count === 1
                    ? "1 DAY"
                    : `${streak.count} DAYS`
                  : "—",
              tileClass:
                streak.kind === "active"
                  ? "border-orange-400/60 bg-card/40"
                  : "border-white/5 bg-card/40",
            },
          ]}
        />
        <TradeExtremesTile
          best={bestPositive}
          worst={worstNegative}
          currencySymbol={currencySymbol}
          bestLabel={t("dashboard.bestTrade")}
          worstLabel={t("dashboard.worstTrade")}
          emptyLabel={t("dashboard.noTrades")}
        />
      </section>

      {/* Performance bars */}
      <section className="mb-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[14px] font-bold tracking-tight">
            {barPeriod === "week"
              ? t("dashboard.week")
              : barPeriod === "month"
                ? t("dashboard.month")
                : t("dashboard.year")}
          </h3>
          <div className="flex rounded-lg border border-white/5 bg-black/40 p-0.5">
            {(["week", "month", "year"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setBarPeriod(p)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider transition-all ${
                  barPeriod === p ? "bg-secondary text-foreground" : "text-muted-foreground"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div className="flex h-16 items-end justify-between gap-1.5 px-1">
          {bars.map((d, i) => {
            const ratio = Math.abs(d.pnl) / maxAbs;
            const h = Math.max(6, Math.round(ratio * 64));
            const isLast = i === bars.length - 1;
            const up = d.pnl >= 0;
            return (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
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
                <span className="text-[9px] font-medium text-muted-foreground">{d.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <AlertDialog
        open={confirmReset}
        onOpenChange={(o) => {
          setConfirmReset(o);
          if (!o) setResetDeleteTrades(false);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("dashboard.resetTitle", "Reset account?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("dashboard.resetDesc", 'Balance and stats for "{{name}}" reset to zero.', {
                name: activeAccount?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="mt-2 flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-3 text-left">
            <Checkbox
              checked={resetDeleteTrades}
              onCheckedChange={(v) => setResetDeleteTrades(v === true)}
              className="mt-0.5"
            />
            <span className="text-sm">
              <span className="block font-medium">
                {t("dashboard.resetDeleteTrades", "Also delete trades in the journal")}
              </span>
              <span className="block text-xs text-muted-foreground">
                {t(
                  "dashboard.resetDeleteTradesHint",
                  "If unchecked, your trades stay in the journal and only the dashboard starts fresh.",
                )}
              </span>
            </span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel", "Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleReset}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t("dashboard.reset", "Reset")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={changeBalanceOpen} onOpenChange={setChangeBalanceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change starting balance</AlertDialogTitle>
            <AlertDialogDescription>
              Set a new starting balance for "{activeAccount?.name}". Your existing trades stay and
              their P&amp;L keeps applying on top.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="relative mt-2">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
              {currencySymbol}
            </span>
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              autoFocus
              value={changeBalanceValue}
              onChange={(e) => setChangeBalanceValue(e.target.value)}
              placeholder="100000"
              className="pl-8"
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleChangeStartingBalance();
              }}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={removeBalanceOpen} onOpenChange={setRemoveBalanceOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove balance (payout)</AlertDialogTitle>
            <AlertDialogDescription>
              Record a payout from "{activeAccount?.name}". The amount is subtracted from your
              balance and shown in your journal with the reason you enter.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="mt-2 space-y-2">
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                −{currencySymbol}
              </span>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                autoFocus
                value={removeBalanceValue}
                onChange={(e) => setRemoveBalanceValue(e.target.value)}
                placeholder="2000"
                className="pl-10"
              />
            </div>
            <Input
              value={removeBalanceReason}
              onChange={(e) => setRemoveBalanceReason(e.target.value)}
              placeholder="Reason (e.g. Payout FTMO)"
              maxLength={80}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                handleRemoveBalance();
              }}
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Remove"}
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

      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent className="max-w-md">
          <div className="space-y-1">
            <h2 className="text-lg font-bold tracking-tight">Manage accounts</h2>
            <p className="text-xs text-muted-foreground">
              Rename or delete your trading accounts. You can't delete your last account.
            </p>
          </div>
          <div className="mt-4 max-h-[60vh] space-y-2 overflow-y-auto pr-1">
            {accounts.map((a) => (
              <ManageAccountRow
                key={a.id}
                account={a}
                isActive={a.id === activeAccount?.id}
                canDelete={accounts.length > 1}
                onRenamed={() => queryClient.invalidateQueries({ queryKey: ["accounts"] })}
                onAskDelete={() => setDeleteAccountId(a.id)}
              />
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteAccountId}
        onOpenChange={(o) => {
          if (!o) {
            setDeleteAccountId(null);
            setConfirmDeleteJournal(false);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this account?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the account{" "}
              <span className="font-semibold text-foreground">
                "{accounts.find((a) => a.id === deleteAccountId)?.name}"
              </span>{" "}
              together with every trade saved in its journal. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="mt-2 flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-left text-sm">
            <Checkbox
              checked={confirmDeleteJournal}
              onCheckedChange={(v) => setConfirmDeleteJournal(v === true)}
              className="mt-0.5"
            />
            <span className="text-muted-foreground">
              I understand that all journal entries for this account will be permanently deleted.
            </span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!confirmDeleteJournal}
              onClick={async (e) => {
                if (!confirmDeleteJournal) {
                  e.preventDefault();
                  return;
                }
                const id = deleteAccountId;
                if (!id) return;
                const { data: u } = await supabase.auth.getUser();
                if (!u.user) return;
                const { error: tErr } = await supabase.from("trades").delete().eq("account_id", id);
                if (tErr) return toast.error(tErr.message);
                if (profile?.active_account_id === id) {
                  const next = accounts.find((a) => a.id !== id);
                  if (next) {
                    await supabase
                      .from("profiles")
                      .update({ active_account_id: next.id })
                      .eq("id", u.user.id);
                  }
                }
                const { error } = await supabase.from("accounts").delete().eq("id", id);
                if (error) return toast.error(error.message);
                toast.success("Account and journal deleted");
                setDeleteAccountId(null);
                setConfirmDeleteJournal(false);
                queryClient.invalidateQueries({ queryKey: ["accounts"] });
                queryClient.invalidateQueries({ queryKey: ["profile"] });
                queryClient.invalidateQueries({ queryKey: ["trades"] });
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={unlockOpen} onOpenChange={setUnlockOpen}>
        <DialogContent className="overflow-hidden border-white/10 bg-card p-0 sm:max-w-sm">
          <div className="relative overflow-hidden bg-gradient-to-br from-primary/30 via-primary/10 to-transparent px-6 pt-7 pb-5">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,oklch(0.78_0.18_155/0.25),transparent_60%)]" />
            <div className="relative">
              <h2 className="text-2xl font-bold tracking-tight">Need more accounts?</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                You already have 5 accounts. Unlock unlimited accounts for a one-time payment.
              </p>
            </div>
          </div>
          <div className="px-6 pb-6 pt-5">
            <button
              onClick={async () => {
                setUnlockLoading(true);
                try {
                  const { unlockAccountSlots } = await import("@/lib/accounts.functions");
                  await unlockAccountSlots();
                  toast.success("Unlocked! You can now create more accounts.");
                  setUnlockOpen(false);
                  queryClient.invalidateQueries({ queryKey: ["profile"] });
                } catch (e) {
                  toast.error("Something went wrong", {
                    description: e instanceof Error ? e.message : "Please try again.",
                  });
                } finally {
                  setUnlockLoading(false);
                }
              }}
              disabled={unlockLoading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-4 text-sm font-bold text-black shadow-lg shadow-white/10 transition active:scale-[0.98] disabled:opacity-60"
            >
              {unlockLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Apple className="h-4 w-4 fill-black" />
              )}
              {unlockLoading ? "Processing…" : "Unlock for €0.49 lifetime"}
            </button>
            <p className="mt-3 text-center text-[10px] text-muted-foreground">
              Billed through your Apple ID. One-time purchase.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EquityChart({
  equity,
  tradeCount,
  startingBalance,
  currencySymbol,
  emptyLabel,
  addTradeLabel,
  onAddTrade,
  dataReady,
  dataKey,
  onReveal,
}: {
  equity: { date: string; value: number }[];
  tradeCount: number;
  startingBalance: number;
  currencySymbol: string;
  emptyLabel: string;
  addTradeLabel: string;
  onAddTrade: () => void;
  dataReady: boolean;
  dataKey: string;
  onReveal?: () => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [readyDataKey, setReadyDataKey] = useState<string | null>(null);

  useEffect(() => {
    setReadyDataKey(null);
    setSize(null);
    if (!dataReady) return;

    const el = wrapRef.current;
    if (!el) return;
    let revealTimer: ReturnType<typeof setTimeout> | undefined;
    let raf = 0;
    const scheduleReveal = () => {
      // Restart the timer on every layout change so the chart only appears
      // once the container size has settled — otherwise it pops in fully
      // rendered and the reveal animation looks like a flash.
      if (revealTimer) clearTimeout(revealTimer);
      setReadyDataKey(null);
      revealTimer = setTimeout(() => {
        raf = requestAnimationFrame(() => {
          setReadyDataKey(dataKey);
          onReveal?.();
        });
      }, 120);
    };
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setSize((prev) => {
          if (prev && Math.abs(prev.w - r.width) < 1 && Math.abs(prev.h - r.height) < 1) {
            return prev;
          }
          scheduleReveal();
          return { w: r.width, h: r.height };
        });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      if (revealTimer) clearTimeout(revealTimer);
    };
  }, [dataKey, dataReady, onReveal]);


  const green = "oklch(0.78 0.18 155)";
  const red = "oklch(0.68 0.22 25)";
  const base = startingBalance;
  const values = equity.map((e) => e.value);
  const rawMax = Math.max(...values, base);
  const rawMin = Math.min(...values, base);
  const pad = Math.max(1, (rawMax - rawMin) * 0.1);
  const max = rawMax + pad;
  const min = rawMin - pad;
  const span = max - min || 1;
  const off = Math.min(1, Math.max(0, (max - base) / span));

  // With very few points a spline has nothing to bend around, so the line looks
  // like a straight ramp. Insert eased in-between samples so it flows softly.
  const chartData = useMemo(() => {
    if (equity.length === 0 || equity.length > 3) {
      return equity.map((p) => ({ ...p, real: true }));
    }
    const steps = 14;
    const out: Array<{ date: string; value: number; real: boolean }> = [];
    for (let i = 0; i < equity.length - 1; i++) {
      const a = equity[i];
      const b = equity[i + 1];
      const at = new Date(a.date).getTime();
      const bt = new Date(b.date).getTime();
      for (let s = 0; s < steps; s++) {
        const tRaw = s / steps;
        const eased = tRaw * tRaw * (3 - 2 * tRaw); // smoothstep
        out.push({
          date: new Date(at + (bt - at) * tRaw).toISOString(),
          value: a.value + (b.value - a.value) * eased,
          real: s === 0,
        });
      }
    }
    out.push({ ...equity[equity.length - 1], real: true });
    return out;
  }, [equity]);


  return (
    <div ref={wrapRef} className="mt-5 h-32 overflow-visible">
      {!dataReady ? null : tradeCount === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-3">
          <p className="text-[12px] font-medium text-muted-foreground">{emptyLabel}</p>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={onAddTrade}
            aria-label={addTradeLabel}
            className="h-9 w-9 rounded-full border border-border/60"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
      ) : size && readyDataKey === dataKey ? (
        <div
          key={`${Math.round(size.w)}x${Math.round(size.h)}`}
          className="dashboard-chart-reveal h-full w-full overflow-visible"
        >
          <AreaChart
            width={size.w}
            height={size.h}
            data={chartData}
            margin={{ left: 10, right: 10, top: 12, bottom: 12 }}
          >
            <defs>
              <linearGradient id="heroLineSplit" x1="0" y1="0" x2="0" y2="1">
                <stop offset={off} stopColor={green} />
                <stop offset={off} stopColor={red} />
              </linearGradient>
              <linearGradient id="heroFillSplit" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={green} stopOpacity={0.05} />
                <stop offset={off} stopColor={green} stopOpacity={0.45} />
                <stop offset={off} stopColor={red} stopOpacity={0.45} />
                <stop offset="100%" stopColor={red} stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <XAxis dataKey="date" hide />
            <YAxis hide domain={[min, max]} />
            <ReferenceLine y={base} stroke="oklch(1 0 0 / 0.16)" strokeWidth={0.5} />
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
              type="natural"
              dataKey="value"
              stroke="url(#heroLineSplit)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="url(#heroFillSplit)"
              baseValue={base}
              isAnimationActive={false}
              dot={(props: {
                cx?: number;
                cy?: number;
                index?: number;
                payload?: { value: number; real?: boolean };
              }) => {
                const { cx, cy, index, payload } = props;
                if (cx == null || cy == null || payload?.real === false)
                  return <g key={`d-${index}`} />;
                const color = (payload?.value ?? base) >= base ? green : red;
                return (
                  <circle
                    key={`d-${index}`}
                    cx={cx}
                    cy={cy}
                    r={equity.length > 40 ? 1.5 : 2.5}
                    fill={color}
                    fillOpacity={0.9}
                  />
                );
              }}

              activeDot={{
                r: 4.5,
                strokeWidth: 2,
                stroke: "oklch(0.15 0.008 240)",
              }}
            />
          </AreaChart>
        </div>
      ) : null}
    </div>
  );
}


function TradeExtremesTile({
  best,
  worst,
  currencySymbol,
  bestLabel,
  worstLabel,
  emptyLabel,
}: {
  best: Trade | null;
  worst: Trade | null;
  currencySymbol: string;
  bestLabel: string;
  worstLabel: string;
  emptyLabel: string;
}) {
  const [page, setPage] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const slides = [
    {
      key: "best",
      dotClass: "bg-success",
      label: bestLabel,
      value: best ? `+${currencySymbol}${Math.abs(Number(best.pnl) || 0).toFixed(0)}` : "—",
      sub: best?.asset ?? emptyLabel,
      valueClass: best ? "text-success" : "",
      tileClass: best ? "border-success/30 bg-success/15" : "border-white/5 bg-card/40",
    },
    {
      key: "worst",
      dotClass: "bg-destructive",
      label: worstLabel,
      value: worst ? `-${currencySymbol}${Math.abs(Number(worst.pnl) || 0).toFixed(0)}` : "—",
      sub: worst?.asset ?? emptyLabel,
      valueClass: worst ? "text-destructive" : "",
      tileClass: worst ? "border-destructive/30 bg-destructive/15" : "border-white/5 bg-card/40",
    },
  ];

  return <SwipeTile slides={slides} />;
}

type SwipeSlide = {
  key: string;
  dotClass: string;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  subClass?: string;
  tileClass?: string;
};

function SwipeTile({ slides }: { slides: SwipeSlide[] }) {
  const [page, setPage] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    setPage(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <div className="relative">
      <div
        ref={ref}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        {slides.map((s) => (
          <div key={s.key} className="w-full flex-none snap-center">
            <div className={`rounded-2xl border p-4 pb-6 ${s.tileClass ?? "border-white/5 bg-card/40"}`}>
              <div className="mb-2 flex items-center gap-2">
                <div className={`h-1.5 w-1.5 rounded-full ${s.dotClass}`} />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {s.label}
                </span>
              </div>
              <div
                className={`text-[22px] font-bold tabular-nums leading-tight tracking-tight ${s.valueClass ?? ""}`}
              >
                {s.value}
              </div>
              <div
                className={`mt-1 truncate text-[10px] font-medium ${s.subClass ?? "text-muted-foreground"}`}
              >
                {s.sub}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5">
        {slides.map((s, i) => (
          <span
            key={s.key}
            className={`h-1.5 rounded-full transition-all ${
              i === page ? "w-3 bg-foreground/70" : "w-1.5 bg-foreground/25"
            }`}
          />
        ))}
      </div>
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
  tileClass = "border-white/5 bg-card/40",
}: {
  dotClass: string;
  label: string;
  value: string;
  sub: string;
  valueClass?: string;
  subClass?: string;
  tileClass?: string;
}) {
  return (
    <div className={`rounded-2xl border p-4 ${tileClass}`}>
      <div className="mb-2 flex items-center gap-2">
        <div className={`h-1.5 w-1.5 rounded-full ${dotClass}`} />
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <div
        className={`text-[22px] font-bold tabular-nums leading-tight tracking-tight ${valueClass}`}
      >
        {value}
      </div>
      <div className={`mt-1 text-[10px] font-medium ${subClass}`}>{sub}</div>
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
        <p className="mt-2 text-sm text-muted-foreground">
          Just the basics — your past trades stay safe.
        </p>
      </div>

      <div className="space-y-5">
        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Account name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Main FTMO"
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm outline-none transition focus:border-primary/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Starting balance
          </label>
          <input
            value={balance}
            onChange={(e) => setBalance(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder="10000"
            inputMode="decimal"
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm tabular-nums outline-none transition focus:border-primary/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Currency
          </label>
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

function ProfileSetup({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [username, setUsername] = useState("");
  const [birthdate, setBirthdate] = useState("");
  const [country, setCountry] = useState("");
  const [saving, setSaving] = useState(false);

  const usernameOk = /^[a-zA-Z0-9_]{3,20}$/.test(username.trim());
  const ageOk = (() => {
    if (!birthdate) return false;
    const d = new Date(birthdate);
    if (isNaN(d.getTime())) return false;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
    return age >= 13 && age <= 120;
  })();
  const canSave = usernameOk && ageOk && country.trim().length > 0;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) throw new Error("Not authenticated");

      const uname = username.trim();
      const { data: avail } = await supabase.rpc("username_available", { _username: uname });
      if (avail === false) {
        toast.error(t("profile.usernameTaken"));
        setSaving(false);
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          username: uname,
          display_name: uname,
          birthdate,
          country: country.trim(),
        })
        .eq("id", u.user.id);
      if (error) throw error;

      toast.success(t("profile.saved"));
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("profile.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-5 py-6">
      <div className="mb-7 flex flex-col items-center text-center">
        <div className="relative mb-5">
          <div className="absolute inset-0 rounded-full bg-primary/30 blur-2xl" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full border border-white/10 bg-card/80 backdrop-blur-xl">
            <Sparkles className="h-7 w-7 text-primary" />
          </div>
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{t("common.welcome")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{t("profile.tellUs")}</p>
      </div>

      <div className="space-y-5">
        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("profile.username")}
          </label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={t("profile.usernamePlaceholder")}
            maxLength={20}
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm outline-none transition focus:border-primary/60"
          />
          {username && !usernameOk && (
            <p className="mt-1.5 text-[11px] text-destructive">{t("profile.usernameRules")}</p>
          )}
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("profile.birthdate")}
          </label>
          <input
            type="date"
            value={birthdate}
            onChange={(e) => setBirthdate(e.target.value)}
            max={new Date().toISOString().slice(0, 10)}
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm outline-none transition focus:border-primary/60"
          />
        </div>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("profile.country")}
          </label>
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="w-full rounded-2xl border border-white/10 bg-card/60 px-4 py-3.5 text-sm outline-none transition focus:border-primary/60"
          >
            <option value="">{t("profile.selectCountry")}</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.name}>
                {c.flag} {c.name}
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={save}
          disabled={!canSave || saving}
          className="mt-2 flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground glow transition active:scale-[0.98] disabled:opacity-40"
        >
          <Sparkles className="h-4 w-4" />
          {saving ? t("common.saving") : t("common.continue")}
        </button>
      </div>
    </div>
  );
}

function ManageAccountRow({
  account,
  isActive,
  canDelete,
  onRenamed,
  onAskDelete,
}: {
  account: Account;
  isActive: boolean;
  canDelete: boolean;
  onRenamed: () => void;
  onAskDelete: () => void;
}) {
  const [name, setName] = useState(account.name);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const value = name.trim();
    if (value.length < 1 || value.length > 40) {
      return toast.error("Name must be 1–40 characters");
    }
    if (value === account.name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("accounts").update({ name: value }).eq("id", account.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Account renamed");
    setEditing(false);
    onRenamed();
  };

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-white/5 bg-white/[0.02] p-3">
      <div className="min-w-0 flex-1">
        {editing ? (
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoFocus
            className="h-9"
          />
        ) : (
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold">{account.name}</span>
            {isActive && (
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                Active
              </span>
            )}
          </div>
        )}
      </div>
      {editing ? (
        <>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setEditing(false);
              setName(account.name);
            }}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={save} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </>
      ) : (
        <>
          <button
            onClick={() => setEditing(true)}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/5 text-muted-foreground transition hover:text-foreground"
            aria-label="Rename"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={onAskDelete}
            disabled={!canDelete}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/15 text-destructive transition hover:bg-destructive/25 disabled:opacity-30"
            aria-label="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
}
