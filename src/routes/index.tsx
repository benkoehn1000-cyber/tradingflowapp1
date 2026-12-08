import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { prefetchSubscription } from "@/hooks/use-subscription";
import { LOGIN_REQUIRED } from "@/lib/login-gate";

const LAST_ROUTE_KEY = "tj_last_route";
const AUTH_REDIRECT_KEY = "tj_auth_redirect";

async function waitForInitialSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;

  // Ordinary launches have no pending OAuth session. Do not hold a signed-out
  // visitor on an empty page for the callback grace period.
  const params = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (!params.has("code") && !params.has("access_token") && !hash.has("access_token")) {
    return null;
  }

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
      { title: "Trading Flow | Trading Journal for iPhone" },
      { name: "description", content: "Discover Trading Flow for iPhone: your trading journal, AI chart analysis, goals and checklists in one app." },
      { property: "og:title", content: "Trading Flow | Trading Journal for iPhone" },
      { property: "og:description", content: "Discover Trading Flow for iPhone: your trading journal, AI chart analysis, goals and checklists in one app." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  useEffect(() => {

    let cancelled = false;

    (async () => {
      const session = await waitForInitialSession();
      if (cancelled) return;

      if (!session) {
        if (!LOGIN_REQUIRED) {
          navigate({ to: "/dashboard", replace: true });
          return;
        }
        navigate({ to: "/login", search: { redirect: undefined }, replace: true });
        return;
      }

      // Start the provider check now so the app screen can be painted without
      // waiting for it once the redirect lands on a route.
      prefetchSubscription(qc, session.user.id);

      const authTarget = consumeAuthRedirect();
      if (authTarget) {
        navigate({ to: authTarget as "/dashboard", replace: true });
        return;
      }

      // Resume the last page for returning accounts; first launches use the dashboard.
      try {
        const lastRoute = localStorage.getItem(LAST_ROUTE_KEY);
        if (lastRoute?.startsWith("/") && !lastRoute.startsWith("//") && !/^\/(login|onboarding)(\/|\?|$)/.test(lastRoute) && lastRoute !== "/" && !lastRoute.includes("[object Object]")) {
          navigate({ to: lastRoute as "/dashboard", replace: true });
          return;
        }
      } catch {}
      navigate({ to: "/dashboard", replace: true });
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return null;
}
