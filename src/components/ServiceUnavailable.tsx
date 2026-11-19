import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { RefreshCw, LogOut } from "lucide-react";

/**
 * Shown when the subscription check could not be answered at all. It is neither
 * the app nor the purchase screen, so an unanswered check never leaves a blank
 * page and never looks like a missing payment.
 */
export function ServiceUnavailable({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login", search: { redirect: "" }, replace: true });
  };

  return (
    <div className="flex min-h-screen-safe items-center justify-center px-6">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-center">
        <h1 className="text-lg font-semibold text-foreground">{t("errors.serviceUnavailable")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("errors.serviceUnavailableHint")}
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Button onClick={onRetry} className="w-full">
            <RefreshCw className="mr-2 h-4 w-4" />
            {t("errors.tryAgain")}
          </Button>
          <Button variant="ghost" onClick={signOut} className="w-full">
            <LogOut className="mr-2 h-4 w-4" />
            {t("settings.signOut")}
          </Button>
        </div>
      </div>
    </div>
  );
}
