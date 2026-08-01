import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CURRENCY_SYMBOL } from "@/lib/currency";

/** Currency of the user's currently active trading account. */
export function useAccountCurrency() {
  const { data } = useQuery({
    queryKey: ["account-currency", "me"],
    queryFn: async (): Promise<string> => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return "EUR";
      const { data: profile } = await supabase
        .from("profiles")
        .select("active_account_id")
        .eq("id", u.user.id)
        .maybeSingle();
      const activeId = (profile as { active_account_id?: string | null } | null)?.active_account_id;
      const query = supabase
        .from("accounts")
        .select("id,currency")
        .order("created_at", { ascending: true })
        .limit(1);
      const { data: acc } = activeId
        ? await supabase.from("accounts").select("id,currency").eq("id", activeId).maybeSingle()
        : await query.maybeSingle();
      return (acc as { currency?: string | null } | null)?.currency ?? "EUR";
    },
  });
  const currency = data ?? "EUR";
  return { currency, symbol: CURRENCY_SYMBOL(currency) };
}
