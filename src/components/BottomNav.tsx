import { Link, useLocation } from "@tanstack/react-router";
import { BookOpen, Newspaper, Target, LayoutDashboard, MessageSquare } from "lucide-react";

const tabs = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/journal", label: "Journal", icon: BookOpen },
  { to: "/news", label: "News", icon: Newspaper },
  { to: "/goals", label: "Goals", icon: Target },
  { to: "/chat", label: "AI", icon: MessageSquare },
] as const;

export function BottomNav() {
  const loc = useLocation();
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2">
      <div className="glass-strong mx-auto flex max-w-md items-center justify-around rounded-3xl px-2 py-2">
        {tabs.map((t) => {
          const active = loc.pathname.startsWith(t.to);
          const Icon = t.icon;
          return (
            <Link
              key={t.to}
              to={t.to}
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
  );
}
