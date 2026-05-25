import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

const LAST_ROUTE_KEY = "tj_last_route";

export const Route = createFileRoute("/")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login" });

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
