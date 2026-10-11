import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { CandlestickLoader } from "@/components/CandlestickLoader";


const LAST_ROUTE_KEY = "tj_last_route";
const AUTH_REDIRECT_KEY = "tj_auth_redirect";
const SPLASH_DURATION_MS = 1500;

async function waitForInitialSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;

  return new Promise<Session | null>((resolve) => {
    let settled = false;
    let subscription: { unsubscribe: () => void } | undefined;
    const finish = (session: Session | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      subscription?.unsubscribe();
      resolve(session);
    };
    const timer = window.setTimeout(() => finish(null), 8000);
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) finish(session);
    });
    subscription = listener.subscription;
  });
}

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
  head: () => ({
    meta: [
      { title: "Trading Flow | Trading Journal" },
      { name: "description", content: "Open your AI-powered trading journal, performance dashboard, goals and checklists." },
      { property: "og:title", content: "Trading Flow | Trading Journal" },
      { property: "og:description", content: "Open your AI-powered trading journal, performance dashboard, goals and checklists." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();

  useEffect(() => {

    let cancelled = false;

    const splashTimer = new Promise<void>((resolve) =>
      setTimeout(resolve, SPLASH_DURATION_MS)
    );

    (async () => {
      const [session] = await Promise.all([waitForInitialSession(), splashTimer]);
      if (cancelled) return;

      if (!session) {

        navigate({ to: "/login", search: { redirect: undefined }, replace: true });
        return;
      }

      const authTarget = consumeAuthRedirect();
      if (authTarget) {
        navigate({ to: authTarget as "/dashboard", replace: true });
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
