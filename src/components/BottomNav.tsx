import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { BookOpen, Newspaper, Target, LayoutDashboard, Settings, Plus } from "lucide-react";
import { haptic } from "@/hooks/use-haptics";
import { openPaywall, useSubscription } from "@/hooks/use-subscription";

const leftTabs = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/journal", label: "Journal", icon: BookOpen },
] as const;

const rightTabs = [
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

const allTabs = [...leftTabs, ...rightTabs];

export function BottomNav() {
  const loc = useLocation();
  const navigate = useNavigate();
  const { canAddTrade } = useSubscription();

  const handleAdd = () => {
    haptic("selection");
    if (canAddTrade) navigate({ to: "/journal/new" });
    else openPaywall("trades");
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
              aria-label="Add trade"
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
          New trade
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
    </>
  );
}
