import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpen, Newspaper, Target, LayoutDashboard, Plus, TrendingUp } from "lucide-react";
import { useState } from "react";
import { haptic } from "@/hooks/use-haptics";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const leftTabs = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/journal", label: "Journal", icon: BookOpen },
] as const;

const rightTabs = [
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/goals", label: "Goals", icon: Target },
] as const;

const allTabs = [...leftTabs, ...rightTabs];

export function BottomNav() {
  const loc = useLocation();
  const navigate = useNavigate();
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

  const renderTab = (t: (typeof allTabs)[number]) => {
    const active = loc.pathname.startsWith(t.to);
    const Icon = t.icon;
    return (
      <Link
        key={t.to}
        to={t.to}
        onClick={() => haptic("selection")}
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
          {t.label}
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
              aria-label="Add"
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
          New
        </button>
        {allTabs.map((t) => {
          const active = loc.pathname.startsWith(t.to);
          const Icon = t.icon;
          return (
            <Link
              key={t.to}
              to={t.to}
              onClick={() => haptic("selection")}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition-all ${
                active
                  ? "bg-primary/15 text-primary"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
              {t.label}
            </Link>
          );
        })}
      </aside>

      {/* Chooser dialog */}
      <Dialog open={chooserOpen} onOpenChange={setChooserOpen}>
        <DialogContent className="rounded-3xl max-w-sm">
          <DialogHeader>
            <DialogTitle>Create new</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={chooseTrade}
              className="group flex flex-col items-center gap-3 rounded-2xl border border-border/40 bg-gradient-to-br from-primary/15 to-primary/5 p-5 text-center transition-all active:scale-95 hover:border-primary/40"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/20 text-primary ring-1 ring-primary/30">
                <TrendingUp className="h-6 w-6" strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-sm font-semibold">New Trade</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Add to Journey</p>
              </div>
            </button>
            <button
              onClick={chooseGoal}
              className="group flex flex-col items-center gap-3 rounded-2xl border border-border/40 bg-gradient-to-br from-success/15 to-success/5 p-5 text-center transition-all active:scale-95 hover:border-success/40"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-success/20 text-success ring-1 ring-success/30">
                <Target className="h-6 w-6" strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-sm font-semibold">New Goal</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">Add to Goals</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
