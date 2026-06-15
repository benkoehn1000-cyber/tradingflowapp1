import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

const LAST_ROUTE_KEY = "tj_last_route";
const AUTH_REDIRECT_KEY = "tj_auth_redirect";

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
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/login") || target.includes("[object Object]")) {
    return null;
  }
  return target;
}

export const Route = createFileRoute("/")({
  component: IndexRedirect,
});

function IndexRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    (async () => {
    const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!data.session) {
        navigate({ to: "/login", replace: true });
        return;
      }

      const authTarget = consumeAuthRedirect();
      if (authTarget) {
        navigate({ href: authTarget, replace: true });
        return;
      }

      const last = localStorage.getItem(LAST_ROUTE_KEY);
      if (last && last.startsWith("/") && last !== "/" && !last.includes("[object Object]")) {
        navigate({ href: last, replace: true });
        return;
      }
      if (last?.includes("[object Object]")) {
        localStorage.removeItem(LAST_ROUTE_KEY);
      }
      navigate({ to: "/dashboard", replace: true });
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <h1 className="text-xl font-bold">Trading Flow</h1>
      </div>
    </main>
  );
}
