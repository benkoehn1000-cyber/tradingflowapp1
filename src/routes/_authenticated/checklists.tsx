import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Plus, X, Filter, Check, History, Pencil, Copy, GripVertical } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  const moveItem = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0) return;
    setNewItems((arr) => {
      const next = [...arr];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    haptic("selection");
  };

  const resetForm = () => {
    setEditingListId(null);
    setNewTitle("");
    setNewItems([{ title: "" }, { title: "" }]);
    setNewFreq("daily");
  };

  useEffect(() => {
    const openChecklist = () => {
      resetForm();
      setAddOpen(true);
    };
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

  // All tasks incl. archived/deleted — used as template history
  const { data: allTasks = [] } = useQuery({
    queryKey: ["daily_tasks_all"],
    queryFn: async () => {
      const { data } = await supabase
        .from("daily_tasks")
        .select("*")
        .order("created_at", { ascending: false });
      return (data ?? []) as (TaskRow & { archived_at: string | null })[];
    },
  });

  const groupLists = (rows: TaskRow[]) => {
    const map = new Map<
      string,
      { listId: string; title: string; freq: ResetFrequency; items: TaskRow[] }
    >();
    for (const row of rows) {
      const key = row.list_id ?? `__solo_${row.id}`;
      const existing = map.get(key);
      if (existing) {
        existing.items.push(row);
      } else {
        map.set(key, {
          listId: key,
          title: row.list_title ?? row.title ?? "",
          freq: (row.reset_frequency ?? "daily") as ResetFrequency,
          items: [row],
        });
      }
    }
    return Array.from(map.values());
  };

  const lists = useMemo(() => groupLists(tasks), [tasks]);
  // History = every checklist ever created (incl. deleted ones), newest first
  const templates = useMemo(() => groupLists(allTasks as TaskRow[]), [allTasks]);

  const loadForEdit = (listId: string) => {
    const list = lists.find((l) => l.listId === listId);
    if (!list) return;
    haptic("selection");
    setEditingListId(list.listId);
    setNewTitle(list.title);
    setNewFreq(list.freq);
    setNewItems(list.items.map((i) => ({ id: i.id, title: i.title })));
    setAddOpen(true);
  };

  const loadAsTemplate = (listId: string) => {
    const list = templates.find((l) => l.listId === listId);
    if (!list) return;
    haptic("selection");
    setEditingListId(null);
    setNewTitle(list.title);
    setNewFreq(list.freq);
    setNewItems(list.items.map((i) => ({ title: i.title })));
    setAddOpen(true);
  };

  const saveChecklist = async () => {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      return;
    }
    if (!newTitle.trim()) {
      setSaving(false);
      return;
    }
    const cleanedItems = newItems
      .map((i) => ({ ...i, title: i.title.trim() }))
      .filter((i) => i.title);
    if (cleanedItems.length === 0) {
      setSaving(false);
      return toast.error(t("checklists.addAtLeastOne"));
    }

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
            .in(
              "id",
              removed.map((r) => r.id),
            );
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
        const { data: existing } = await supabase
          .from("daily_tasks")
          .select("id")
          .is("archived_at", null)
          .eq("user_id", user.id);
        const baseOrder = existing?.length ?? 0;
        const listId =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random()}`;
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
      qc.invalidateQueries({ queryKey: ["daily_tasks_all"] });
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
    <div className="fixed inset-0 flex flex-col overflow-hidden px-4 pt-10 pb-24 md:pl-64">
      <div className="mb-2">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Performance</p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight">{t("checklists.title")}</h1>
      </div>

      <div className="mb-3 -mx-1 flex items-center gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {filterOptions.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => {
              haptic("selection");
              setFilterFreq(opt.key);
            }}
            className={`shrink-0 rounded-full border px-3.5 py-1 text-[11px] font-semibold transition-all active:scale-95 ${
              filterFreq === opt.key
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-border/50 bg-card/50 text-muted-foreground"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <DailyTab filterFreq={filterFreq} onEditList={loadForEdit} />
      </div>

      <Dialog
        open={addOpen}
        onOpenChange={(v) => {
          setAddOpen(v);
          if (!v) resetForm();
        }}
      >
        <DialogContent className="rounded-3xl">
          <DialogHeader>
            <div className="flex justify-start pr-8">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    onClick={() => haptic("selection")}
                    className="flex h-8 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 text-xs font-semibold text-primary transition-all hover:bg-primary/20 active:scale-95"
                    aria-label={t("goals.history", { defaultValue: "History" })}
                  >
                    <History className="h-3.5 w-3.5" />
                    {t("goals.history", { defaultValue: "History" })}
                    {templates.length > 0 && (
                      <span className="ml-0.5 rounded-full bg-primary/20 px-1.5 text-[10px]">
                        {templates.length}
                      </span>
                    )}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  className="max-h-72 w-72 overflow-y-auto rounded-2xl border-border/40 bg-card/95 p-1 backdrop-blur-xl"
                >
                  <DropdownMenuLabel className="text-[10px] uppercase tracking-widest text-muted-foreground">
                    {t("checklists.pickToUse", { defaultValue: "Pick to use as template" })}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {templates.length === 0 ? (
                    <div className="px-3 py-4 text-sm text-muted-foreground">
                      {t("checklists.empty", { defaultValue: "No checklists yet" })}
                    </div>
                  ) : (
                    templates.map((l) => (
                      <DropdownMenuItem
                        key={l.listId}
                        onSelect={() => loadAsTemplate(l.listId)}
                        className="flex min-w-0 cursor-pointer items-center gap-2 rounded-xl px-3 py-2"
                      >
                        <Copy className="h-3.5 w-3.5 shrink-0 opacity-70" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {l.title || t("checklists.title")}
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                            {t(`checklists.freq.${l.freq}`, { defaultValue: l.freq })} ·{" "}
                            {l.items.length}
                          </p>
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <DialogTitle>
              {editingListId
                ? t("checklists.editChecklist", { defaultValue: "Edit checklist" })
                : t("checklists.newChecklist")}
            </DialogTitle>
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
                    onClick={() => {
                      haptic("selection");
                      setNewFreq(f);
                    }}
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
                  <div
                    key={val.id ?? `new-${idx}`}
                    data-item-index={idx}
                    className={`flex items-center gap-2 rounded-xl transition-all ${
                      dragIndex === idx ? "opacity-50" : ""
                    } ${overIndex === idx && dragIndex !== null && dragIndex !== idx ? "ring-1 ring-primary/50" : ""}`}
                  >
                    <span className="w-6 shrink-0 text-center text-xs font-semibold text-muted-foreground">
                      {idx + 1}.
                    </span>
                    <Input
                      placeholder={t("checklists.itemPlaceholder", { n: idx + 1 })}
                      value={val.title}
                      onChange={(e) =>
                        setNewItems((arr) =>
                          arr.map((v, i) => (i === idx ? { ...v, title: e.target.value } : v)),
                        )
                      }
                    />
                    {newItems.length > 1 && (
                      <button
                        type="button"
                        aria-label={t("checklists.reorder", { defaultValue: "Reorder" })}
                        className="flex h-9 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-xl text-muted-foreground active:cursor-grabbing"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                          setDragIndex(idx);
                          setOverIndex(idx);
                          haptic("selection");
                        }}
                        onPointerMove={(e) => {
                          if (dragIndex === null) return;
                          const el = document
                            .elementFromPoint(e.clientX, e.clientY)
                            ?.closest("[data-item-index]") as HTMLElement | null;
                          if (!el) return;
                          const target = Number(el.dataset.itemIndex);
                          if (!Number.isNaN(target)) setOverIndex(target);
                        }}
                        onPointerUp={() => {
                          if (dragIndex !== null && overIndex !== null) moveItem(dragIndex, overIndex);
                          setDragIndex(null);
                          setOverIndex(null);
                        }}
                        onPointerCancel={() => {
                          setDragIndex(null);
                          setOverIndex(null);
                        }}
                      >
                        <GripVertical className="h-4 w-4" />
                      </button>
                    )}
                    {newItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          haptic("selection");
                          setNewItems((arr) => arr.filter((_, i) => i !== idx));
                        }}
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
                onClick={() => {
                  haptic("selection");
                  setNewItems((arr) => [...arr, { title: "" }]);
                }}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border/50 bg-card/30 py-2 text-xs font-semibold text-muted-foreground transition-all hover:bg-card/60 hover:text-foreground active:scale-[0.98]"
              >
                <Plus className="h-4 w-4" /> {t("checklists.addItem")}
              </button>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setAddOpen(false);
                resetForm();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button onClick={saveChecklist} disabled={saving || !newTitle.trim()}>
              {editingListId ? t("common.save", { defaultValue: "Save" }) : t("common.add")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
