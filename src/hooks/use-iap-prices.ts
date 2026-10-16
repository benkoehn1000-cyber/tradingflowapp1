import { useEffect, useState } from "react";
import type { IapPrices } from "@/lib/iap";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export function useIapPrices() {
  const [prices, setPrices] = useState<IapPrices>({ monthly: null, yearly: null });
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { isIapAvailable, initIap, getIapPrices } = await import("@/lib/iap");
      if (!isIapAvailable()) return;
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      await initIap(data.user.id);
      const loaded = await getIapPrices();
      if (!cancelled) setPrices(loaded);
    })().catch((error: unknown) => {
      if (!cancelled) toast.error(error instanceof Error ? error.message : "Could not load Apple subscriptions.");
    });
    return () => { cancelled = true; };
  }, []);
  return prices;
}
