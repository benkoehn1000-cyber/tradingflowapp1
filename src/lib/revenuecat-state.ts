import { createServerOnlyFn } from "@tanstack/react-start";
import { z } from "zod";

const subscriberSchema = z.object({
  subscriber: z.object({
    entitlements: z.record(z.string(), z.object({
      product_identifier: z.string(),
      expires_date: z.string().nullable(),
    })),
  }),
});

// Always read the latest provider state, not the order of webhook deliveries.
export const readRevenueCatState = createServerOnlyFn(async (config: {
  apiKey: string; entitlementId: string; userId: string;
  monthlyProduct?: string; yearlyProduct?: string;
}) => {
  const response = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(config.userId)}`, {
    headers: { Authorization: `Bearer ${config.apiKey}`, Accept: "application/json" },
  });
  if (!response.ok) throw new Error("RevenueCat verification is temporarily unavailable. Please try again.");
  const { subscriber } = subscriberSchema.parse(await response.json());
  const entitlement = subscriber.entitlements[config.entitlementId];
  const expiry = entitlement?.expires_date ?? null;
  const active = !!entitlement && (expiry === null || Date.parse(expiry) > Date.now());
  const product = entitlement?.product_identifier;
  const plan = product && product === config.monthlyProduct ? "monthly"
    : product && product === config.yearlyProduct ? "yearly" : null;
  return { active, plan, expiresAt: active ? expiry : new Date().toISOString() };
});