/**
 * Shared, client-safe helpers for the admin area.
 *
 * Privacy rule: admins only ever see the metadata needed to operate the
 * business (account status, payments, abuse handling). Private user
 * content — trades, notes, goals, checklists, chat messages, images — is
 * never queried here. Contact data is masked and can only be revealed
 * with a documented reason, which is written to the audit log.
 */

/** Columns of `profiles` an admin is allowed to see. */
export const SAFE_PROFILE_COLUMNS =
  "id, username, display_name, avatar_url, subscription_tier, subscription_plan, subscription_expires_at, referral_code, created_at, last_seen, is_online, onboarding_completed, account_limit";

export async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !data) throw new Error("Forbidden");
}

export function maskEmail(email?: string | null) {
  if (!email) return null;
  const [name, domain] = email.split("@");
  if (!domain) return "\u2022\u2022\u2022";
  return `${name.slice(0, 1)}${"\u2022".repeat(Math.max(3, name.length - 1))}@${domain}`;
}

export function maskIp(ip?: string | null) {
  if (!ip) return null;
  if (ip.includes(":")) return `${ip.split(":").slice(0, 2).join(":")}:\u2022\u2022\u2022\u2022`;
  const parts = ip.split(".");
  if (parts.length !== 4) return "\u2022\u2022\u2022";
  return `${parts[0]}.${parts[1]}.\u2022.\u2022`;
}

export async function logAdmin(
  db: any,
  adminId: string,
  action: string,
  targetUserId?: string | null,
  reason?: string | null,
  metadata?: Record<string, unknown>,
) {
  await db.from("admin_audit_log").insert({
    admin_id: adminId,
    action,
    target_user_id: targetUserId ?? null,
    reason: reason ?? null,
    metadata: metadata ?? null,
  });
}

export function randomPassword() {
  const chars = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  for (const b of bytes) out += chars[b % chars.length];
  return `Tf!${out}9#`;
}
