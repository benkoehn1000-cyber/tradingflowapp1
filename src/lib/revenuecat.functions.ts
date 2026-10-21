import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// The Apple SDK key is publishable; no secret API key is returned here.
export const getRevenueCatConfiguration = createServerFn({ method: "GET" }).handler(async () => ({
  iosKey: process.env["REVENUECAT_IOS_PUBLIC_KEY"] ?? "",
  entitlementId: process.env["REVENUECAT_ENTITLEMENT_ID"] ?? "",
  monthlyProduct: process.env["REVENUECAT_MONTHLY_PRODUCT_ID"] ?? "",
  yearlyProduct: process.env["REVENUECAT_YEARLY_PRODUCT_ID"] ?? "",
}));

export const syncRevenueCatSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const apiKey = process.env["REVENUECAT_SECRET_API_KEY"];
    const entitlementId = process.env["REVENUECAT_ENTITLEMENT_ID"];
    if (!apiKey || !entitlementId) throw new Error("RevenueCat subscription verification is not configured yet.");
    const { readRevenueCatState } = await import("./revenuecat-state");
    const state = await readRevenueCatState({
      apiKey, entitlementId, userId: context.userId,
      monthlyProduct: process.env["REVENUECAT_MONTHLY_PRODUCT_ID"],
      yearlyProduct: process.env["REVENUECAT_YEARLY_PRODUCT_ID"],
    });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!state.active) {
      // Admin-granted access (plan not from the App Store) must survive syncs.
      const { data: p } = await supabaseAdmin
        .from("profiles")
        .select("subscription_tier, subscription_plan, subscription_expires_at")
        .eq("id", context.userId)
        .maybeSingle();
      const { isManualGrantActive } = await import("./subscription-access");
      if (p && isManualGrantActive(p.subscription_tier, p.subscription_plan, p.subscription_expires_at)) {
        return { active: true, plan: p.subscription_plan, expiresAt: p.subscription_expires_at };
      }
    }
    // Only provider-verified entitlement state may change App Store subscription fields.
    const { error } = await supabaseAdmin.from("profiles").update({
      subscription_tier: state.active ? "pro" : "free",
      subscription_plan: state.plan,
      subscription_expires_at: state.expiresAt,
    }).eq("id", context.userId);
    if (error) throw new Error("Could not save the verified subscription. Please restore purchases to retry.");
    return state;
  });