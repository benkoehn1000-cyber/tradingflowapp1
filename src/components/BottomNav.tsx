import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpen, NotebookPen, Target, LayoutDashboard, Plus, TrendingUp, ListChecks } from "lucide-react";

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { haptic } from "@/hooks/use-haptics";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { Dialog, DialogContent } from "@/components/ui/dialog";

const leftTabs = [
  { to: "/dashboard", labelKey: "nav.home", icon: LayoutDashboard },
  { to: "/journal", labelKey: "nav.journal", icon: BookOpen },
] as const;

const rightTabs = [
  { to: "/goals", labelKey: "nav.checklists", icon: ListChecks, action: "checklists" as const },
  { to: "/goals", labelKey: "nav.goals", icon: Target },
] as const;

const allTabs = [...leftTabs, ...rightTabs];


export function BottomNav() {
  const loc = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { canAddTrade } = useSubscription();
  const [chooserOpen, setChooserOpen] = useState(false);

  const handleAdd = () => {
    haptic("selection");
    setChooserOpen(true);
  };

  const chooseTrade = () => {
    setChooserOpen(false);
    haptic("selection");
    if (canAddTrade) navigate({ to: "/journal/new" });
    else openPaywall("trades");
  };

  const chooseGoal = async () => {
    setChooserOpen(false);
    haptic("selection");
    await navigate({ to: "/goals" });
    // Defer so the goals page mounts and its listener is attached.
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-new-goal"));
    }, 50);
  };

  const chooseChecklist = async () => {
    setChooserOpen(false);
    haptic("selection");
    await navigate({ to: "/goals" });
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-new-checklist"));
    }, 50);
  };

  const chooseNote = async () => {
    setChooserOpen(false);
    haptic("selection");
    await navigate({ to: "/notes" });
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent("open-new-note"));
    }, 50);
  };


  const renderTab = (tab: (typeof allTabs)[number]) => {
    const action = "action" in tab ? tab.action : undefined;
    const active = action === "checklists"
      ? loc.pathname.startsWith("/goals") && loc.hash === "#checklists"
      : tab.to === "/goals"
        ? loc.pathname.startsWith("/goals") && loc.hash !== "#checklists"
        : loc.pathname.startsWith(tab.to);
    const Icon = tab.icon;
    const handleClick = (e: React.MouseEvent) => {
      haptic("selection");
      if (action === "checklists") {
        e.preventDefault();
        navigate({ to: "/goals", hash: "checklists" });
        setTimeout(() => window.dispatchEvent(new CustomEvent("switch-to-checklists")), 30);
      }
    };
    return (
      <Link
        key={tab.labelKey}
        to={tab.to}
        onClick={handleClick}
        className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl px-2 py-2 transition-all ${
          active ? "text-primary" : "text-muted-foreground"
        }`}
      >
        <div className={`relative ${active ? "scale-110" : ""} transition-transform`}>
          <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
          {active && (
            <div className="absolute -inset-2 -z-10 rounded-full bg-primary/15 blur-md" />
          )}
        </div>
        <span className={`text-[10px] ${active ? "font-semibold" : "font-medium"}`}>
          {t(tab.labelKey)}
        </span>
      </Link>
    );
  };


  return (
    <>
      {/* iPhone — bottom tab bar with center FAB */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 md:hidden">
        <div className="glass-strong relative mx-auto flex max-w-md items-center justify-around rounded-3xl px-2 py-2">
          {leftTabs.map(renderTab)}

          {/* Center FAB spacer */}
          <div className="flex flex-1 items-start justify-center">
            <button
              onClick={handleAdd}
              aria-label={t("nav.add")}
              className="-mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg glow ring-4 ring-background transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.75} />
            </button>
          </div>

          {rightTabs.map(renderTab)}
        </div>
      </nav>

      {/* iPad / desktop — sidebar */}
      <aside className="fixed left-0 top-0 z-50 hidden h-full w-64 flex-col gap-1 border-r border-border/40 bg-card/40 px-4 pt-safe pb-safe backdrop-blur-2xl md:flex">
        <div className="mt-6 mb-8 px-3">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Trading</p>
          <h2 className="text-2xl font-bold tracking-tight text-gradient">Flow</h2>
        </div>
        <button
          onClick={handleAdd}
          className="mb-2 flex items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground glow transition-transform active:scale-95"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          {t("nav.new")}
        </button>
        {allTabs.map((tab) => {
          const action = "action" in tab ? tab.action : undefined;
          const active = action === "checklists"
            ? loc.pathname.startsWith("/goals") && loc.hash === "#checklists"
            : tab.to === "/goals"
              ? loc.pathname.startsWith("/goals") && loc.hash !== "#checklists"
              : loc.pathname.startsWith(tab.to);
          const Icon = tab.icon;
          const handleClick = (e: React.MouseEvent) => {
            haptic("selection");
            if (action === "checklists") {
              e.preventDefault();
              navigate({ to: "/goals", hash: "checklists" });
              setTimeout(() => window.dispatchEvent(new CustomEvent("switch-to-checklists")), 30);
            }
          };
          return (
            <Link
              key={tab.labelKey}
              to={tab.to}
              onClick={handleClick}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-all ${
                active
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
              {t(tab.labelKey)}
            </Link>
          );
        })}

      </aside>

      {/* Chooser dialog */}
      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="rounded-3xl border-0 bg-transparent p-0 shadow-none max-w-sm">
          <div className="glass-strong overflow-hidden rounded-3xl border border-border/40 shadow-2xl">
            {/* Header */}
            <div className="px-6 pt-6 pb-4">
              <p className="text-xs font-medium uppercase tracking-[0.15em] text-muted-foreground">{t("addMenu.title")}</p>
            </div>

            <div className="flex flex-col gap-3 px-6 pb-6">
              {/* Big Trade Card */}
              <button
                onClick={chooseTrade}
                className="group relative flex items-center gap-4 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-primary/10 to-transparent p-5 text-left transition-all duration-300 hover:border-primary/30 active:scale-[0.98]"
              >
                <div className="absolute inset-0 bg-primary/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-[0_0_20px_rgba(0,212,165,0.15)] ring-1 ring-primary/20 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/25 group-hover:shadow-[0_0_30px_rgba(0,212,165,0.25)]">
                  <TrendingUp className="h-7 w-7" strokeWidth={2.5} />
                </div>
                <div className="relative">
                  <p className="text-[15px] font-semibold tracking-tight">{t("addMenu.newTrade")}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{t("addMenu.newTradeDesc")}</p>
                </div>
                <div className="relative ml-auto text-muted-foreground transition-all duration-300 group-hover:translate-x-1 group-hover:text-primary">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </div>
              </button>

              {/* Bottom row: Goal + Checklist + Note */}
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={chooseGoal}
                  className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-accent/10 to-transparent p-3 text-center transition-all duration-300 hover:border-accent/30 active:scale-[0.98]"
                >
                  <div className="absolute inset-0 bg-accent/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent shadow-[0_0_15px_rgba(96,165,250,0.15)] ring-1 ring-accent/20 transition-all duration-300 group-hover:scale-110 group-hover:bg-accent/25">
                    <Target className="h-5 w-5" strokeWidth={2.5} />
                  </div>
                  <p className="relative text-xs font-semibold tracking-tight">{t("addMenu.newGoal")}</p>
                </button>

                <button
                  onClick={chooseChecklist}
                  className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-warning/10 to-transparent p-3 text-center transition-all duration-300 hover:border-warning/30 active:scale-[0.98]"
                >
                  <div className="absolute inset-0 bg-warning/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-warning/15 text-warning shadow-[0_0_15px_rgba(251,191,36,0.15)] ring-1 ring-warning/20 transition-all duration-300 group-hover:scale-110 group-hover:bg-warning/25">
                    <ListChecks className="h-5 w-5" strokeWidth={2.5} />
                  </div>
                  <p className="relative text-xs font-semibold tracking-tight">{t("addMenu.newChecklist")}</p>
                </button>

                <button
                  onClick={chooseNote}
                  className="group relative flex flex-col items-center gap-2 overflow-hidden rounded-2xl border border-border/40 bg-gradient-to-br from-primary/10 to-transparent p-3 text-center transition-all duration-300 hover:border-primary/30 active:scale-[0.98]"
                >
                  <div className="absolute inset-0 bg-primary/5 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-primary/15 text-primary shadow-[0_0_15px_rgba(0,212,165,0.15)] ring-1 ring-primary/20 transition-all duration-300 group-hover:scale-110 group-hover:bg-primary/25">
                    <NotebookPen className="h-5 w-5" strokeWidth={2.5} />
                  </div>
                  <p className="relative text-xs font-semibold tracking-tight">{t("addMenu.newNote", { defaultValue: "Notiz" })}</p>
                </button>
              </div>

            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
