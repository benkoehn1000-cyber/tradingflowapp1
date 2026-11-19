import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  SAFE_PROFILE_COLUMNS,
  assertAdmin,
  findUserIdByEmail,
  logAdmin,
  maskEmail,
  maskIp,
  randomPassword,
} from "./admin-privacy";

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
    const q = String(data.q ?? "").trim().slice(0, 100);
    let query = db
      .from("profiles")
      .select("id, username, display_name, avatar_url, subscription_tier, created_at, last_seen")
      .order("created_at", { ascending: false })
      .limit(30);
    if (q) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(q);
      if (isUuid) {
        query = query.eq("id", q);
      } else {
        // Keep only plain search characters so filter syntax cannot be injected.
        const safe = q.replace(/[^\p{L}\p{N} _.@-]/gu, "");
        if (!safe) return [];
        query = query.or(`username.ilike.%${safe}%,display_name.ilike.%${safe}%`);
      }
    }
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

    // Every sub-query is optional: one failing lookup (e.g. auth admin API or
    // the session RPC) must never block the whole detail view.
    const ok = <T,>(r: PromiseSettledResult<T>): any =>
      r.status === "fulfilled" ? r.value : null;

    const [profileR, authR, purchasesR, sessionsR, tradesR, rolesR] = await Promise.allSettled([
      db.from("profiles").select(SAFE_PROFILE_COLUMNS).eq("id", data.userId).maybeSingle(),
      db.auth.admin.getUserById(data.userId),
      db
        .from("purchases")
        .select("id, product, amount_cents, currency, status, influencer_code, created_at")
        .eq("user_id", data.userId)
        .order("created_at", { ascending: false }),
      db.rpc("admin_user_sessions", { _user_id: data.userId }),
      db.from("trades").select("id", { count: "exact", head: true }).eq("user_id", data.userId),
      db.from("user_roles").select("role").eq("user_id", data.userId),
    ]);

    const profile = ok(profileR)?.data ?? null;
    const authUser = ok(authR)?.data?.user ?? null;
    const purchases = ok(purchasesR)?.data ?? [];
    const sessions = ok(sessionsR)?.data ?? [];
    const roles = ok(rolesR)?.data ?? [];

    return {
      profile,
      // Masked by design – use adminRevealEmail (with a reason) if truly needed.
      emailMasked: maskEmail(authUser?.email),
      emailConfirmed: !!authUser?.email_confirmed_at,
      provider: authUser?.app_metadata?.provider ?? null,
      createdAt: authUser?.created_at ?? profile?.created_at ?? null,
      lastSignInAt: authUser?.last_sign_in_at ?? null,
      sessionCount: sessions.length,
      sessions: sessions.slice(0, 8).map((s: any) => ({
        id: s.id,
        updated_at: s.updated_at,
        ip: maskIp(s.ip),
      })),
      purchases,
      tradeCount: ok(tradesR)?.count ?? 0,
      roles: roles.map((r: any) => r.role),
    };
  });

/** Daily signups and purchases for the chart on the overview tab. */
export const adminSeries = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { days?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const days = Math.min(Math.max(data.days ?? 30, 7), 365);
    const from = new Date(Date.now() - (days - 1) * 86400000);
    from.setHours(0, 0, 0, 0);

    const [signups, purchases] = await Promise.all([
      db.from("profiles").select("created_at").gte("created_at", from.toISOString()),
      db
        .from("purchases")
        .select("created_at, amount_cents")
        .gte("created_at", from.toISOString()),
    ]);

    const key = (d: Date) => d.toISOString().slice(0, 10);
    const buckets: Record<string, { day: string; users: number; purchases: number; revenue: number }> =
      {};
    for (let i = 0; i < days; i++) {
      const d = new Date(from.getTime() + i * 86400000);
      buckets[key(d)] = { day: key(d), users: 0, purchases: 0, revenue: 0 };
    }
    for (const r of signups.data ?? []) {
      const b = buckets[key(new Date(r.created_at))];
      if (b) b.users += 1;
    }
    for (const r of purchases.data ?? []) {
      const b = buckets[key(new Date(r.created_at))];
      if (b) {
        b.purchases += 1;
        b.revenue += (r.amount_cents ?? 0) / 100;
      }
    }

    const rows = Object.values(buckets);
    let cumulative = 0;
    return rows.map((r) => {
      cumulative += r.users;
      return { ...r, cumulativeUsers: cumulative };
    });
  });

export const adminRevealEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; reason: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const reason = (data.reason ?? "").trim();
    if (reason.length < 5) throw new Error("Bitte einen nachvollziehbaren Grund angeben.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: res } = await db.auth.admin.getUserById(data.userId);
    await logAdmin(db, context.userId, "reveal_email", data.userId, reason);
    return { email: res?.user?.email ?? null };
  });

export const adminSetRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: "admin" | "moderator"; enabled: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId && data.role === "admin" && !data.enabled) {
      throw new Error("Du kannst dir selbst die Admin-Rolle nicht entziehen.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    if (data.enabled) {
      await db
        .from("user_roles")
        .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
    } else {
      await db.from("user_roles").delete().eq("user_id", data.userId).eq("role", data.role);
    }
    await logAdmin(db, context.userId, data.enabled ? "grant_role" : "revoke_role", data.userId, null, {
      role: data.role,
    });
    return { ok: true };
  });

export const adminGrowthStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const iso = (days: number) => new Date(Date.now() - days * 86400000).toISOString();

    const [new7, new30, active7, purchases30, activePro] = await Promise.all([
      db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", iso(7)),
      db.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", iso(30)),
      db.from("profiles").select("id", { count: "exact", head: true }).gte("last_seen", iso(7)),
      db.from("purchases").select("amount_cents").gte("created_at", iso(30)),
      db
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("subscription_tier", "pro"),
    ]);

    return {
      newUsers7: new7.count ?? 0,
      newUsers30: new30.count ?? 0,
      activeUsers7: active7.count ?? 0,
      revenue30Cents: (purchases30.data ?? []).reduce(
        (s: number, p: any) => s + (p.amount_cents ?? 0),
        0,
      ),
      purchases30: (purchases30.data ?? []).length,
      activePro: activePro.count ?? 0,
    };
  });

export const adminAuditLog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: rows, error } = await db
      .from("admin_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(80);
    if (error) throw new Error(error.message);
    const ids = Array.from(
      new Set([
        ...(rows ?? []).map((r: any) => r.admin_id),
        ...(rows ?? []).map((r: any) => r.target_user_id).filter(Boolean),
      ]),
    );
    let names: Record<string, string> = {};
    if (ids.length) {
      const { data: profs } = await db
        .from("profiles")
        .select("id, username, display_name")
        .in("id", ids);
      names = Object.fromEntries(
        (profs ?? []).map((p: any) => [p.id, p.username ?? p.display_name ?? p.id.slice(0, 8)]),
      );
    }
    return (rows ?? []).map((r: any) => ({
      ...r,
      adminName: names[r.admin_id] ?? r.admin_id.slice(0, 8),
      targetName: r.target_user_id ? (names[r.target_user_id] ?? r.target_user_id.slice(0, 8)) : null,
    }));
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
    await logAdmin(supabaseAdmin as any, context.userId, "cancel_subscription", data.userId);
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
    await logAdmin(supabaseAdmin as any, context.userId, "grant_pro", data.userId);
    return { ok: true };
  });

/** Give a user a free Pro period (1 month or 1 year) that expires automatically. */
export const adminGrantFreePeriod = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; period: "month" | "year" }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    // Extend an existing future expiry instead of shortening it.
    const { data: prof } = await db
      .from("profiles")
      .select("subscription_expires_at")
      .eq("id", data.userId)
      .maybeSingle();
    const current = prof?.subscription_expires_at
      ? new Date(prof.subscription_expires_at)
      : null;
    const from = current && current.getTime() > Date.now() ? current : new Date();
    const expires = new Date(from);
    if (data.period === "year") expires.setFullYear(expires.getFullYear() + 1);
    else expires.setMonth(expires.getMonth() + 1);

    const { error } = await db
      .from("profiles")
      .update({
        subscription_tier: "pro",
        subscription_plan: data.period === "year" ? "free_year" : "free_month",
        subscription_expires_at: expires.toISOString(),
      })
      .eq("id", data.userId);
    if (error) throw new Error(error.message);
    await logAdmin(db, context.userId, "grant_free_period", data.userId, null, {
      period: data.period,
      expires_at: expires.toISOString(),
    });
    return { ok: true, expiresAt: expires.toISOString() };
  });



export const adminDeleteUser = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; reason?: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) throw new Error("Du kannst dich nicht selbst löschen.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).auth.admin.deleteUser(data.userId);
    if (error) throw new Error(error.message);
    await logAdmin(supabaseAdmin as any, context.userId, "delete_user", data.userId, data.reason ?? null);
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

export const adminCreateInfluencer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { username: string; note?: string; mode?: "new" | "existing"; email?: string }) =>
      input,
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const username = data.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    if (!username) throw new Error("Ungültiger Username");
    const code = username.toUpperCase().slice(0, 12);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;

    // Existing user: no new account, just creator status + code.
    // If no account exists for that email, create one with a password.
    if (data.mode === "existing") {
      const targetEmail = (data.email ?? "").trim().toLowerCase();
      if (!targetEmail) throw new Error("E-Mail fehlt");
      const found = await findUserIdByEmail(db, targetEmail);
      let userId = found?.id ?? null;
      let password: string | null = null;
      if (!userId) {
        password = randomPassword();
        const { data: created, error: authErr } = await db.auth.admin.createUser({
          email: targetEmail,
          password,
          email_confirm: true,
          user_metadata: { display_name: username },
        });
        if (authErr) throw new Error(authErr.message);
        userId = created?.user?.id as string;
        await db
          .from("profiles")
          .update({ username, display_name: username })
          .eq("id", userId);
      }
      await db.from("profiles").update({ subscription_tier: "pro" }).eq("id", userId);
      const { error: infErr } = await db.from("influencers").insert({
        user_id: userId,
        username,
        email: targetEmail,
        code,
        note: data.note ?? null,
        created_by: context.userId,
      });
      if (infErr) throw new Error(infErr.message);
      await logAdmin(db, context.userId, "grant_creator", userId, null, {
        code,
        accountCreated: !!password,
      });
      return { email: targetEmail, password, code, userId, existing: !password };
    }


    const email = `${username}@tradingflow.store`;
    const password = randomPassword();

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

    return { email, password, code, userId, existing: false };
  });

export const adminListAdmins = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: roles, error } = await db
      .from("user_roles")
      .select("user_id, created_at")
      .eq("role", "admin")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = (roles ?? []).map((r: any) => r.user_id);
    if (ids.length === 0) return [];
    const { data: profiles } = await db
      .from("profiles")
      .select(SAFE_PROFILE_COLUMNS)
      .in("id", ids);
    const byId = new Map((profiles ?? []).map((p: any) => [p.id, p]));
    return (roles ?? []).map((r: any) => {
      const p: any = byId.get(r.user_id) ?? {};
      return {
        userId: r.user_id,
        created_at: r.created_at,
        username: p.username ?? null,
        display_name: p.display_name ?? null,
        subscription_tier: p.subscription_tier ?? null,
        isSelf: r.user_id === context.userId,
      };
    });
  });

export const adminAddAdminByEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { email: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const email = (data.email ?? "").trim().toLowerCase();
    if (!email) throw new Error("E-Mail fehlt");
    const found = await findUserIdByEmail(db, email);
    let userId = found?.id ?? null;
    let password: string | null = null;
    if (!userId) {
      // No account for this email yet -> create one with a generated password.
      password = randomPassword();
      const { data: created, error: authErr } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { display_name: email.split("@")[0] },
      });
      if (authErr) throw new Error(authErr.message);
      userId = created?.user?.id as string;
    }
    const { error } = await db
      .from("user_roles")
      .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
    if (error) throw new Error(error.message);
    // Admins use the app without paying for a subscription.
    await db.from("profiles").update({ subscription_tier: "pro" }).eq("id", userId);
    await logAdmin(db, context.userId, "grant_role", userId, null, {
      role: "admin",
      accountCreated: !!password,
    });
    return { ok: true, userId, email, password };

  });

export const adminRemoveAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.userId === context.userId) {
      throw new Error("Du kannst dir selbst die Admin-Rolle nicht entziehen.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { error } = await db
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", "admin");
    if (error) throw new Error(error.message);
    await logAdmin(db, context.userId, "revoke_role", data.userId, null, { role: "admin" });
    return { ok: true };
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
        .select("id, username, subscription_tier, created_at")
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
