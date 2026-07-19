import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { Plus, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { haptic } from "@/hooks/use-haptics";
import { DailyTab } from "./goals";

export const Route = createFileRoute("/_authenticated/checklists")({
  component: ChecklistsPage,
});

function ChecklistsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newItems, setNewItems] = useState<string[]>(["", ""]);
  const [newFreq, setNewFreq] = useState<"daily" | "weekly" | "monthly">("daily");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const openChecklist = () => setAddOpen(true);
    window.addEventListener("open-new-checklist", openChecklist);
    return () => window.removeEventListener("open-new-checklist", openChecklist);
  }, []);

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

  return (
    <div className="fixed inset-0 flex flex-col overflow-hidden px-5 pt-14 pb-28 md:pl-64">
      <div className="mb-5 shrink-0">
        <p className="text-xs uppercase tracking-widest text-muted-foreground">Performance</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("checklists.title")}</h1>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        <DailyTab />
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
