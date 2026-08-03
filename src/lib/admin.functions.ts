import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden");
}

export const amIAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: !!data };
  });

export const adminStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const [users, pro, purchases, influencers, trades] = await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }),
      db
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("subscription_tier", "pro"),
      db.from("purchases").select("amount_cents"),
      db.from("influencers").select("id", { count: "exact", head: true }),
      db.from("trades").select("id", { count: "exact", head: true }),
    ]);
    const revenue = (purchases.data ?? []).reduce(
      (s: number, p: any) => s + (p.amount_cents ?? 0),
      0,
    );
    return {
      users: users.count ?? 0,
      pro: pro.count ?? 0,
      purchases: (purchases.data ?? []).length,
      revenueCents: revenue,
      influencers: influencers.count ?? 0,
      trades: trades.count ?? 0,
    };
  });

export const adminSearchUsers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { q?: string }) => input ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const q = (data.q ?? "").trim();
    let query = db
      .from("profiles")
      .select("id, username, display_name, avatar_url, subscription_tier, created_at, last_seen")
      .order("created_at", { ascending: false })
      .limit(30);
    if (q) query = query.or(`username.ilike.%${q}%,display_name.ilike.%${q}%,id.eq.${q}`);
    const { data: rows, error } = await query;
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const adminGetUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const [{ data: profile }, authRes, { data: purchases }, { data: sessions }, trades] =
      await Promise.all([
        db.from("profiles").select("*").eq("id", data.userId).maybeSingle(),
        db.auth.admin.getUserById(data.userId),
        db
          .from("purchases")
          .select("*")
          .eq("user_id", data.userId)
          .order("created_at", { ascending: false }),
        db.rpc("admin_user_sessions", { _user_id: data.userId }),
        db.from("trades").select("id", { count: "exact", head: true }).eq("user_id", data.userId),
      ]);

    const authUser = authRes?.data?.user ?? null;
    return {
      profile,
      email: authUser?.email ?? null,
      emailConfirmed: !!authUser?.email_confirmed_at,
      provider: authUser?.app_metadata?.provider ?? null,
      createdAt: authUser?.created_at ?? null,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
      signInCount: (sessions ?? []).length,
      sessions: sessions ?? [],
      purchases: purchases ?? [],
      tradeCount: trades?.count ?? 0,
    };
  });

export const adminCancelSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("profiles")
      .update({ subscription_tier: "free", subscription_plan: null, subscription_expires_at: null })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminGrantPro = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("profiles")
      .update({ subscription_tier: "pro", subscription_plan: "admin", subscription_expires_at: null })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("Du kannst dich nicht selbst löschen.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminListInfluencers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any)
      .from("influencers")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

function randomPassword() {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += chars[b % chars.length];
  return `Tf!${out}9#`;
}

export const adminCreateInfluencer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { username: string; note?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const username = data.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    if (!username) throw new Error("Ungültiger Username");
    const email = `${username}@tradingflow.store`;
    const password = randomPassword();
    const code = username.toUpperCase().slice(0, 12);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: created, error: authErr } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: username },
    });
    if (authErr) throw new Error(authErr.message);
    const userId = created?.user?.id as string;

    await db
      .from("profiles")
      .update({ subscription_tier: "pro", username, display_name: username })
      .eq("id", userId);

    const { error: infErr } = await db.from("influencers").insert({
      user_id: userId,
      username,
      email,
      code,
      note: data.note ?? null,
      created_by: context.userId,
    });
    if (infErr) throw new Error(infErr.message);

    return { email, password, code, userId };
  });

export const adminDeleteInfluencer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; deleteAccount?: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row } = await db
      .from("influencers")
      .select("user_id")
      .eq("id", data.id)
      .maybeSingle();
    await db.from("influencers").delete().eq("id", data.id);
    if (data.deleteAccount && row?.user_id) {
      await db.auth.admin.deleteUser(row.user_id);
    }
    return { ok: true };
  });

export const adminListPurchases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db
      .from("purchases")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    const ids = Array.from(new Set((data ?? []).map((p: any) => p.user_id)));
    let names: Record<string, string> = {};
    if (ids.length) {
      const { data: profs } = await db
        .from("profiles")
        .select("id, username, display_name")
        .in("id", ids);
      names = Object.fromEntries(
        (profs ?? []).map((p: any) => [p.id, p.username ?? p.display_name ?? p.id]),
      );
    }
    return (data ?? []).map((p: any) => ({ ...p, userName: names[p.user_id] ?? p.user_id }));
  });

export const adminInfluencerStats = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    const { data: inf, error } = await db
      .from("influencers")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!inf) throw new Error("Nicht gefunden");

    const [{ data: users }, { data: purchases }] = await Promise.all([
      db
        .from("profiles")
        .select("id, username, display_name, subscription_tier, created_at")
        .eq("referral_code", inf.code)
        .order("created_at", { ascending: false }),
      db.from("purchases").select("*").eq("influencer_code", inf.code),
    ]);

    const list = users ?? [];
    const active = list.filter((u: any) => u.subscription_tier === "pro");
    const inactive = list.filter((u: any) => u.subscription_tier !== "pro");
    const revenueCents = (purchases ?? []).reduce(
      (s: number, p: any) => s + (p.amount_cents ?? 0),
      0,
    );
    const percent = Number(inf.commission_percent ?? 0);

    return {
      influencer: inf,
      commissionPercent: percent,
      totalUsers: list.length,
      activeUsers: active.length,
      inactiveUsers: inactive.length,
      purchases: (purchases ?? []).length,
      revenueCents,
      payoutCents: Math.round((revenueCents * percent) / 100),
      users: list,
    };
  });

export const adminSetInfluencerCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; percent: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const percent = Math.max(0, Math.min(100, Number(data.percent) || 0));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any)
      .from("influencers")
      .update({ commission_percent: percent })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true, percent };
  });
