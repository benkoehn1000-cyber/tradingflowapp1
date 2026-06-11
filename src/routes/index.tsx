import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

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
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login" });

    const authTarget = consumeAuthRedirect();
    if (authTarget) throw redirect({ href: authTarget });

    const last = localStorage.getItem(LAST_ROUTE_KEY);
    if (last && last.startsWith("/") && last !== "/" && !last.includes("[object Object]")) {
      throw redirect({ href: last });
    }
    if (last?.includes("[object Object]")) {
      localStorage.removeItem(LAST_ROUTE_KEY);
    }
    throw redirect({ to: "/dashboard" });
  },
  component: () => null,
});
