import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { TradingCalendar } from "@/components/TradingCalendar";

export const Route = createFileRoute("/_authenticated/calendar")({
  component: CalendarPage,
});

function CalendarPage() {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen px-4 pt-12 pb-32">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => navigate({ to: "/dashboard" })}
          aria-label="Back"
          className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-secondary/40 text-muted-foreground transition active:scale-95"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="flex-1">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
            Trading Kalender
          </p>
          <h1 className="text-xl font-bold tracking-tight">Performance</h1>
        </div>
      </div>
      <TradingCalendar />
    </div>
  );
}
