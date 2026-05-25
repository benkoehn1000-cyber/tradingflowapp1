import { Link, useLocation } from "@tanstack/react-router";
import { BookOpen, Newspaper, Target, LayoutDashboard, MessageSquare, Settings, Users } from "lucide-react";
import { haptic } from "@/hooks/use-haptics";

const tabs = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/journal", label: "Journal", icon: BookOpen },
  { to: "/community", label: "Chat", icon: Users },
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/chat", label: "AI", icon: MessageSquare },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function BottomNav() {
  const loc = useLocation();

  return (
    <>
      {/* iPhone — bottom tab bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 md:hidden">
        <div className="glass-strong mx-auto flex max-w-md items-center justify-around rounded-3xl px-2 py-2">
          {tabs.map((t) => {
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
          })}
        </div>
      </nav>

      {/* iPad / desktop — sidebar */}
      <aside className="fixed left-0 top-0 z-50 hidden h-full w-64 flex-col gap-1 border-r border-border/40 bg-card/40 px-4 pt-safe pb-safe backdrop-blur-2xl md:flex">
        <div className="mt-6 mb-8 px-3">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Trade</p>
          <h2 className="text-2xl font-bold tracking-tight text-gradient">Journey</h2>
        </div>
        {tabs.map((t) => {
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
