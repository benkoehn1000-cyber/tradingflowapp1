import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useServerFn } from "@tanstack/react-start";
import { checkCreatorCode, saveCreatorCode } from "@/lib/subscription.functions";
import { toast } from "sonner";
import { ArrowRight, BadgeCheck, Check, Heart, Loader2, X } from "lucide-react";

type Props = {
  onDone: () => void | Promise<void>;
};

/**
 * Clean post-purchase screen: thank-you + optional creator (influencer) code.
 */
export function SupportCreator({ onDone }: Props) {
  const { t } = useTranslation();
  const check = useServerFn(checkCreatorCode);
  const save = useServerFn(saveCreatorCode);

  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "valid" | "invalid">("idle");
  const [finishing, setFinishing] = useState(false);

  const onCheck = async () => {
    const value = code.trim();
    if (!value || checking) return;
    setChecking(true);
    try {
      const res = await check({ data: { code: value } });
      setStatus(res.valid ? "valid" : "invalid");
    } catch {
      setStatus("invalid");
    } finally {
      setChecking(false);
    }
  };

  const onSave = async () => {
    if (status !== "valid" || saving) return;
    setSaving(true);
    try {
      const res = await save({ data: { code: code.trim() } });
      if (!res.ok) {
        setStatus("invalid");
        return;
      }
      toast.success(t("creator.saved"));
      setFinishing(true);
      await onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : t("creator.invalid"));
    } finally {
      setSaving(false);
    }
  };

  const skip = async () => {
    setFinishing(true);
    await onDone();
  };

  return (
    <div className="flex min-h-screen flex-col items-center px-6 pt-16 pb-8">
      <div className="relative mb-6">
        <div className="absolute inset-0 rounded-full bg-primary/25 blur-2xl" />
        <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/30 bg-primary/10">
          <BadgeCheck className="h-7 w-7 text-primary" />
        </div>
      </div>

      <p className="text-[10px] uppercase tracking-[0.2em] text-primary">
        {t("creator.welcomeKicker")}
      </p>
      <h1 className="mt-2 text-center text-2xl font-bold tracking-tight">
        {t("creator.welcomeTitle")}
      </h1>
      <p className="mt-2 max-w-xs text-center text-[13px] text-muted-foreground">
        {t("creator.welcomeSubtitle")}
      </p>

      <div className="mt-9 w-full max-w-sm rounded-2xl border border-border/60 bg-secondary/30 p-5">
        <div className="flex items-center gap-2">
          <Heart className="h-4 w-4 text-primary" />
          <h2 className="text-[15px] font-semibold">{t("creator.supportTitle")}</h2>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {t("creator.supportSubtitle")}
        </p>

        <div className="mt-4 flex items-center gap-2">
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.toUpperCase());
              setStatus("idle");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCheck();
            }}
            placeholder={t("creator.placeholder")}
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className={`h-11 flex-1 rounded-xl border bg-background px-3 text-sm font-semibold uppercase tracking-wider outline-none transition-colors ${
              status === "valid"
                ? "border-success"
                : status === "invalid"
                  ? "border-destructive"
                  : "border-border focus:border-primary"
            }`}
          />
          <button
            onClick={onCheck}
            disabled={!code.trim() || checking}
            aria-label={t("creator.check")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground transition-all active:scale-95 disabled:opacity-40"
          >
            {checking ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Check className="h-5 w-5" />
            )}
          </button>
        </div>

        {status === "valid" && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-success">
            <Check className="h-3.5 w-3.5" /> {t("creator.valid")}
          </p>
        )}
        {status === "invalid" && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-destructive">
            <X className="h-3.5 w-3.5" /> {t("creator.invalid")}
          </p>
        )}

        <button
          onClick={onSave}
          disabled={status !== "valid" || saving}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground transition-all active:scale-[0.98] disabled:opacity-40"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("common.save")}
        </button>
      </div>

      <div className="mt-auto w-full max-w-sm pt-8">
        <button
          onClick={skip}
          disabled={finishing}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-secondary/40 py-3.5 text-sm font-semibold text-foreground transition-all active:scale-[0.98] disabled:opacity-60"
        >
          {t("creator.continueToApp")}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
