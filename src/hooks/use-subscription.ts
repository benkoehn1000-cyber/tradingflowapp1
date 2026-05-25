import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useSubscription() {
  return useQuery({
    queryKey: ["subscription"],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) return { tier: "free" as const, isPro: false };
      const { data } = await supabase
        .from("profiles")
        .select("subscription_tier")
        .eq("id", userData.user.id)
        .maybeSingle();
      const tier = (data?.subscription_tier ?? "free") as "free" | "pro";
      return { tier, isPro: tier === "pro" };
    },
  });
}

export async function countTradesToday(userId: string): Promise<number> {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const { count } = await supabase
    .from("trades")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .gte("traded_at", start.toISOString());
  return count ?? 0;
}
