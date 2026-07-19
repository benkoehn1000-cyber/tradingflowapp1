import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Plus, X, Filter, Check, ListChecks, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";
import { DailyTab } from "./goals";

type ResetFrequency = "daily" | "weekly" | "monthly";

type TaskRow = {
  id: string;
  title: string;
  sort_order: number;
  list_id: string | null;
  list_title: string | null;
  reset_frequency?: ResetFrequency | null;
  created_at: string;
};

type ItemDraft = { id?: string; title: string };

export const Route = createFileRoute("/_authenticated/checklists")({
  component: ChecklistsPage,
});

function ChecklistsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [newItems, setNewItems] = useState<ItemDraft[]>([{ title: "" }, { title: "" }]);
  const [newFreq, setNewFreq] = useState<ResetFrequency>("daily");
  const [saving, setSaving] = useState(false);
  const [filterFreq, setFilterFreq] = useState<"all" | ResetFrequency>("all");

  const resetForm = () => {
    setEditingListId(null);
    setNewTitle("");
    setNewItems([{ title: "" }, { title: "" }]);
    setNewFreq("daily");
  };

  useEffect(() => {
    const openChecklist = () => { resetForm(); setAddOpen(true); };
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
      return (data ?? []) as TaskRow[];
    },
  });

  // Group tasks into lists
  const lists = useMemo(() => {
    const map = new Map<string, { listId: string; title: string; freq: ResetFrequency; items: TaskRow[] }>();
    for (const row of tasks) {
      if (!row.list_id) continue;
      const key = row.list_id;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(row);
      } else {
        map.set(key, {
          listId: row.list_id,
          title: row.list_title ?? "",
          freq: (row.reset_frequency ?? "daily") as ResetFrequency,
          items: [row],
        });
      }
    }
    return Array.from(map.values());
  }, [tasks]);

  const loadList = (listId: string) => {
    const list = lists.find((l) => l.listId === listId);
    if (!list) return;
    haptic("selection");
    setEditingListId(list.listId);
    setNewTitle(list.title);
    setNewFreq(list.freq);
    setNewItems(list.items.map((i) => ({ id: i.id, title: i.title })));
    setAddOpen(true);
  };

  const saveChecklist = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    if (!newTitle.trim()) { setSaving(false); return; }
    const cleanedItems = newItems.map((i) => ({ ...i, title: i.title.trim() })).filter((i) => i.title);
    if (cleanedItems.length === 0) { setSaving(false); return toast.error(t("checklists.addAtLeastOne")); }

    try {
      if (editingListId) {
        // Update existing list: update kept items, insert new ones, archive removed
        const original = lists.find((l) => l.listId === editingListId);
        const keptIds = new Set(cleanedItems.filter((i) => i.id).map((i) => i.id!));
        const removed = original?.items.filter((i) => !keptIds.has(i.id)) ?? [];

        // Archive removed items
        if (removed.length) {
          await supabase
            .from("daily_tasks")
            .update({ archived_at: new Date().toISOString() })
            .in("id", removed.map((r) => r.id));
        }

        // Update / insert
        const baseOrder = 0;
        for (let idx = 0; idx < cleanedItems.length; idx++) {
          const it = cleanedItems[idx];
          if (it.id) {
            await supabase
              .from("daily_tasks")
              .update({
                title: it.title,
                sort_order: baseOrder + idx,
                list_title: newTitle.trim(),
                reset_frequency: newFreq,
              })
              .eq("id", it.id);
          } else {
            await supabase.from("daily_tasks").insert({
              user_id: user.id,
              title: it.title,
              sort_order: baseOrder + idx,
              list_id: editingListId,
              list_title: newTitle.trim(),
              reset_frequency: newFreq,
            } as any);
          }
        }
        toast.success(t("checklists.updated", { defaultValue: "Checklist updated" }));
      } else {
        const { data: existing } = await supabase.from("daily_tasks").select("id").is("archived_at", null).eq("user_id", user.id);
        const baseOrder = existing?.length ?? 0;
        const listId = (typeof crypto !== "undefined" && "randomUUID" in crypto) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
        const rows = cleanedItems.map((it, idx) => ({
          user_id: user.id,
          title: it.title,
          sort_order: baseOrder + idx,
          list_id: listId,
          list_title: newTitle.trim(),
          reset_frequency: newFreq,
        }));
        const { error } = await supabase.from("daily_tasks").insert(rows as any);
        if (error) throw error;
      }

      haptic("success");
      resetForm();
      setAddOpen(false);
      qc.invalidateQueries({ queryKey: ["daily_tasks"] });
    } catch (e: any) {
      toast.error(e?.message ?? "Error");
    } finally {
      setSaving(false);
    }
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

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <DailyTab filterFreq={filterFreq} />
      </div>


      <Dialog open={addOpen} onOpenChange={(v) => { setAddOpen(v); if (!v) resetForm(); }}>
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <div className="flex items-center gap-3 pr-6">
              {lists.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => haptic("selection")}
                      className="flex h-8 items-center gap-1.5 rounded-full border border-border/50 bg-secondary/40 px-3 text-xs font-semibold text-foreground/80 transition-all hover:bg-secondary active:scale-95"
                      aria-label={t("checklists.existing", { defaultValue: "Existing checklists" })}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      {t("checklists.existing", { defaultValue: "Existing" })}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="max-h-72 w-64 overflow-y-auto rounded-2xl border-border/40 bg-card/95 backdrop-blur-xl">
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {t("checklists.pickToEdit", { defaultValue: "Pick to edit or reuse" })}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {lists.map((l) => (
                      <DropdownMenuItem
                        key={l.listId}
                        onClick={() => loadList(l.listId)}
                        className={`rounded-xl ${editingListId === l.listId ? "bg-primary/15 text-primary" : ""}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <Pencil className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{l.title || t("checklists.title")}</p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {t(`checklists.freq.${l.freq}`, { defaultValue: l.freq })} · {l.items.length}
                            </p>
                          </div>
                        </div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
              <DialogTitle>
                {editingListId
                  ? t("checklists.editChecklist", { defaultValue: "Edit checklist" })
                  : t("checklists.newChecklist")}
              </DialogTitle>
              {lists.length > 0 && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      onClick={() => haptic("selection")}
                      className="flex h-8 items-center gap-1.5 rounded-full border border-border/50 bg-secondary/40 px-3 text-xs font-semibold text-foreground/80 transition-all hover:bg-secondary active:scale-95"
                      aria-label={t("checklists.existing", { defaultValue: "Existing checklists" })}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      {t("checklists.existing", { defaultValue: "Existing" })}
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="max-h-72 w-64 overflow-y-auto rounded-2xl border-border/40 bg-card/95 backdrop-blur-xl">
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      {t("checklists.pickToEdit", { defaultValue: "Pick to edit or reuse" })}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {lists.map((l) => (
                      <DropdownMenuItem
                        key={l.listId}
                        onClick={() => loadList(l.listId)}
                        className={`rounded-xl ${editingListId === l.listId ? "bg-primary/15 text-primary" : ""}`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <Pencil className="h-3.5 w-3.5 shrink-0 opacity-70" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold">{l.title || t("checklists.title")}</p>
                            <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                              {t(`checklists.freq.${l.freq}`, { defaultValue: l.freq })} · {l.items.length}
                            </p>
                          </div>
                        </div>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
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
                  <div key={val.id ?? `new-${idx}`} className="flex items-center gap-2">
                    <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">{idx + 1}.</span>
                    <Input
                      placeholder={t("checklists.itemPlaceholder", { n: idx + 1 })}
                      value={val.title}
                      onChange={(e) => setNewItems((arr) => arr.map((v, i) => (i === idx ? { ...v, title: e.target.value } : v)))}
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
                onClick={() => { haptic("selection"); setNewItems((arr) => [...arr, { title: "" }]); }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/50 bg-card/30 py-2 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/60 hover:text-foreground active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" /> {t("checklists.addItem")}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setAddOpen(false); resetForm(); }}>{t("common.cancel")}</Button>
            <Button onClick={saveChecklist} disabled={saving || !newTitle.trim()}>
              {editingListId ? t("common.save", { defaultValue: "Save" }) : t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
