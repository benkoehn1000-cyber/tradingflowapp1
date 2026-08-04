import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { CandlestickLoader } from "@/components/CandlestickLoader";

const LAST_ROUTE_KEY = "tj_last_route";
const AUTH_REDIRECT_KEY = "tj_auth_redirect";
const SPLASH_DURATION_MS = 3000;

function consumeAuthRedirect() {
  if (typeof window === "undefined") return null;
  const read = (store: Storage) => {
    try {
      const target = store.getItem(AUTH_REDIRECT_KEY);
      store.removeItem(AUTH_REDIRECT_KEY);
      return target;
    } catch {
      return null;
    }
  };
  const target = read(sessionStorage) || read(localStorage);
  if (
    !target ||
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.startsWith("/login") ||
    target.includes("[object Object]")
  ) {
    return null;
  }
  return target;
}

export const Route = createFileRoute("/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const splashTimer = new Promise<void>((resolve) =>
      setTimeout(resolve, SPLASH_DURATION_MS)
    );

    (async () => {
      const [{ data }] = await Promise.all([supabase.auth.getSession(), splashTimer]);
      if (cancelled) return;
      setSplashDone(true);

      if (!data.session) {
        navigate({ to: "/login", search: { redirect: undefined }, replace: true });
        return;
      }

      const authTarget = consumeAuthRedirect();
      if (authTarget) {
        navigate({ href: authTarget, replace: true });
        return;
      }

      // Always land on the dashboard when opening the app.
      try {
        localStorage.removeItem(LAST_ROUTE_KEY);
      } catch {}
      navigate({ to: "/dashboard", replace: true });
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <CandlestickLoader />
      </div>
    </main>
  );
}
