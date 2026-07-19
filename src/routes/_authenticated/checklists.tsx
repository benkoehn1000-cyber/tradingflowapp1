import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Plus, X, Flame, Filter, Check } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";
import { DailyTab, computeDailyStreak } from "./goals";

type ResetFrequency = "daily" | "weekly" | "monthly";

export const Route = createFileRoute("/_authenticated/checklists")({
  component: ChecklistsPage,
});

function todayKey(d = new Date()): string {
  return d.toLocaleDateString("en-CA");
}

function ChecklistsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newItems, setNewItems] = useState<string[]>(["", ""]);
  const [newFreq, setNewFreq] = useState<ResetFrequency>("daily");
  const [saving, setSaving] = useState(false);
  const [filterFreq, setFilterFreq] = useState<"all" | ResetFrequency>("all");

  useEffect(() => {
    const openChecklist = () => setAddOpen(true);
    window.addEventListener("open-new-checklist", openChecklist);
    return () => window.removeEventListener("open-new-checklist", openChecklist);
  }, []);

  const { data: tasks = [] } = useQuery({
    queryKey: ["daily_tasks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("daily_tasks")
        .select("*")
        .is("archived_at", null)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      return (data ?? []) as { id: string; reset_frequency?: ResetFrequency | null }[];
    },
  });

  const { data: completions = [] } = useQuery({
    queryKey: ["daily_completions"],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 120);
      const { data } = await supabase
        .from("daily_completions")
        .select("task_id, completed_date")
        .gte("completed_date", todayKey(since));
      return (data ?? []) as { task_id: string; completed_date: string }[];
    },
  });

  const byDate = new Map<string, Set<string>>();
  for (const c of completions) {
    if (!byDate.has(c.completed_date)) byDate.set(c.completed_date, new Set());
    byDate.get(c.completed_date)!.add(c.task_id);
  }
  const dailyTaskIds = tasks.filter((t) => (t.reset_frequency ?? "daily") === "daily").map((t) => t.id);
  const streak = computeDailyStreak(byDate, dailyTaskIds);

  const addChecklist = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    if (!newTitle.trim()) { setSaving(false); return; }
    const items = newItems.map((i) => i.trim()).filter(Boolean);
    if (items.length === 0) { setSaving(false); return toast.error(t("checklists.addAtLeastOne")); }
    const { data: existing } = await supabase.from("daily_tasks").select("id").is("archived_at", null).eq("user_id", user.id);
    const baseOrder = existing?.length ?? 0;
    const listId = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const rows = items.map((title, idx) => ({
      user_id: user.id,
      title,
      sort_order: baseOrder + idx,
      list_id: listId,
      list_title: newTitle.trim(),
      reset_frequency: newFreq,
    }));
    const { error } = await supabase.from("daily_tasks").insert(rows as any);
    setSaving(false);
    if (error) return toast.error(error.message);
    setNewTitle(""); setNewItems(["", ""]); setNewFreq("daily"); setAddOpen(false);
    haptic("success");
    qc.invalidateQueries({ queryKey: ["daily_tasks"] });
  };

  const filterOptions: { key: "all" | ResetFrequency; label: string }[] = [
    { key: "all", label: t("checklists.filterAll", { defaultValue: "All" }) },
    { key: "daily", label: t("checklists.freq.daily", { defaultValue: "Daily" }) },
    { key: "weekly", label: t("checklists.freq.weekly", { defaultValue: "Weekly" }) },
    { key: "monthly", label: t("checklists.freq.monthly", { defaultValue: "Monthly" }) },
  ];

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden px-5 pt-14 pb-28 md:pl-64">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
          <h1 className="mt-0.5 text-3xl font-bold tracking-tight">{t("checklists.title")}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 ring-1 ${
              streak > 0
                ? "bg-orange-500/15 text-orange-400 ring-orange-500/40"
                : "bg-muted/30 text-muted-foreground ring-border/40"
            }`}
            aria-label={t("checklists.streak")}
          >
            <Flame className={`h-4 w-4 ${streak > 0 ? "animate-pulse" : ""}`} strokeWidth={2.5} />
            <span className="text-sm font-bold tabular-nums">{streak}</span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onClick={() => haptic("selection")}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-border/50 bg-card/50 text-foreground/80 transition-all active:scale-95"
                aria-label={t("common.filter", { defaultValue: "Filter" })}
              >
                <Filter className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-2xl border-border/40 bg-card/95 backdrop-blur-xl">
              {filterOptions.map((opt) => (
                <DropdownMenuItem
                  key={opt.key}
                  onClick={() => { haptic("selection"); setFilterFreq(opt.key); }}
                  className={`rounded-xl ${filterFreq === opt.key ? "bg-primary/15 text-primary" : ""}`}
                >
                  <span className="flex flex-1 items-center justify-between gap-4">
                    {opt.label}
                    {filterFreq === opt.key && <Check className="h-4 w-4" />}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <DailyTab filterFreq={filterFreq} />
      </div>


      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <DialogTitle>{t("checklists.newChecklist")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="cl-title">{t("checklists.titleLabel")}</Label>
              <Input
                id="cl-title"
                autoFocus
                placeholder={t("checklists.titlePlaceholder")}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <div>
              <Label>{t("checklists.resetFrequency", { defaultValue: "Reset frequency" })}</Label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["daily", "weekly", "monthly"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => { haptic("selection"); setNewFreq(f); }}
                    className={`rounded-2xl border px-3 py-2 text-xs font-semibold capitalize transition-all ${
                      newFreq === f
                        ? "border-primary/40 bg-primary/15 text-primary"
                        : "border-border/50 bg-secondary/40 text-muted-foreground hover:bg-secondary hover:text-foreground"
                    }`}
                  >
                    {t(`checklists.freq.${f}`, { defaultValue: f })}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>{t("checklists.items")}</Label>
              <div className="space-y-2">
                {newItems.map((val, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                    <Input
                      placeholder={t("checklists.itemPlaceholder", { n: idx + 1 })}
                      value={val}
                      onChange={(e) => setNewItems((arr) => arr.map((v, i) => (i === idx ? e.target.value : v)))}
                    />
                    {newItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => { haptic("selection"); setNewItems((arr) => arr.filter((_, i) => i !== idx)); }}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                        aria-label="Remove"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => { haptic("selection"); setNewItems((arr) => [...arr, ""]); }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/50 bg-card/30 py-2 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/60 hover:text-foreground active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" /> {t("checklists.addItem")}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={addChecklist} disabled={saving || !newTitle.trim()}>{t("common.add")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
