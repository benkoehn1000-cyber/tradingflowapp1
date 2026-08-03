import { supabase } from "@/integrations/supabase/client";
import { APP_NAME, APP_VERSION } from "./app-info";

const USER_TABLES = [
  { table: "profiles", column: "id" },
  { table: "accounts", column: "user_id" },
  { table: "trades", column: "user_id" },
  { table: "trade_notes", column: "user_id" },
  { table: "goals", column: "user_id" },
  { table: "user_goals", column: "user_id" },
  { table: "daily_tasks", column: "user_id" },
  { table: "daily_completions", column: "user_id" },
  { table: "purchases", column: "user_id" },
  { table: "push_subscriptions", column: "user_id" },
] as const;

/** Collects everything we store about the signed-in user as portable JSON (GDPR art. 20). */
export async function buildUserDataExport() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("not-authenticated");

  const data: Record<string, unknown> = {};
  for (const { table, column } of USER_TABLES) {
    try {
      const { data: rows, error } = await (supabase as any)
        .from(table)
        .select("*")
        .eq(column, user.id);
      data[table] = error ? { error: error.message } : (rows ?? []);
    } catch (e) {
      data[table] = { error: (e as Error).message };
    }
  }

  return {
    app: APP_NAME,
    appVersion: APP_VERSION,
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      createdAt: user.created_at,
      lastSignInAt: user.last_sign_in_at,
      provider: user.app_metadata?.provider,
    },
    localPreferences:
      typeof window === "undefined"
        ? {}
        : Object.fromEntries(
            Object.keys(window.localStorage)
              .filter((k) => k.startsWith("pref:") || k.startsWith("app."))
              .map((k) => [k, window.localStorage.getItem(k)]),
          ),
    data,
  };
}

export async function downloadUserDataExport() {
  const payload = await buildUserDataExport();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tradingflow-data-export-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
