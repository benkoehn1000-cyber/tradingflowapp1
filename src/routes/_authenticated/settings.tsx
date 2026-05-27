import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  User as UserIcon,
  Mail,
  Lock,
  LogOut,
  Settings as SettingsIcon,
  ShieldCheck,
  AtSign,
  AlertTriangle,
  Trash2,
  Loader2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({ component: SettingsPage });

function SettingsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email, email_confirmed_at: user.email_confirmed_at } as any;
    },
  });

  const [displayName, setDisplayName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [savingTwoFa, setSavingTwoFa] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accept1, setAccept1] = useState(false);
  const [accept2, setAccept2] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [deleting, setDeleting] = useState(false);

  const nameChanges = profile?.display_name_change_count ?? 0;
  const canChangeName = nameChanges < 1;
  const twoFa = profile?.two_factor_email_enabled ?? false;

  const saveName = async () => {
    const next = displayName.trim();
    if (next.length < 2) return toast.error("Mindestens 2 Zeichen");
    if (!canChangeName) return toast.error("Anzeigename kann nur einmal geändert werden");
    setSavingName(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: next, display_name_change_count: nameChanges + 1 })
      .eq("id", profile!.id);
    setSavingName(false);
    if (error) return toast.error(error.message);
    toast.success("Anzeigename aktualisiert");
    setDisplayName("");
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
  };

  const verifyEmail = async () => {
    if (!profile?.email) return;
    const { error } = await supabase.auth.resend({ type: "signup", email: profile.email });
    if (error) return toast.error(error.message);
    toast.success("Verifizierungs-E-Mail gesendet");
  };

  const toggleTwoFa = async (enabled: boolean) => {
    if (!profile?.id) return;
    setSavingTwoFa(true);
    const { error } = await supabase
      .from("profiles")
      .update({ two_factor_email_enabled: enabled })
      .eq("id", profile.id);
    setSavingTwoFa(false);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
    if (enabled && profile.email) {
      await supabase.auth.signInWithOtp({ email: profile.email, options: { shouldCreateUser: false } });
      toast.success("Bestätigungs-E-Mail gesendet");
    } else {
      toast.success(enabled ? "2FA aktiviert" : "2FA deaktiviert");
    }
  };

  const changePassword = async () => {
    if (newPassword.length < 6) return toast.error("Mindestens 6 Zeichen");
    if (newPassword !== confirmPassword) return toast.error("Passwörter stimmen nicht überein");
    if (twoFa && profile?.email) {
      await supabase.auth.signInWithOtp({ email: profile.email, options: { shouldCreateUser: false } });
      toast.message("Bestätige zuerst über die E-Mail, dann erneut klicken");
    }
    setSavingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPw(false);
    if (error) return toast.error(error.message);
    toast.success("Passwort aktualisiert");
    setNewPassword("");
    setConfirmPassword("");
  };

  const sendResetEmail = async () => {
    if (!profile?.email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(profile.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return toast.error(error.message);
    toast.success("Reset-Link gesendet");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  };

  const deleteAccount = async () => {
    if (!accept1 || !accept2) return toast.error("Bitte beide Bedingungen akzeptieren");
    if (confirmText !== "LÖSCHEN") return toast.error('Tippe "LÖSCHEN" zur Bestätigung');
    setDeleting(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setDeleting(false);
      return toast.error(error.message);
    }
    await supabase.auth.signOut();
    toast.success("Account gelöscht");
    navigate({ to: "/login" });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 pb-32 pt-8 md:pl-72">
      <div className="flex items-center gap-3">
        <div className="rounded-2xl bg-primary/15 p-3">
          <SettingsIcon className="h-6 w-6 text-primary" />
        </div>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-muted-foreground">Verwalte deinen Account</p>
        </div>
      </div>

      {/* Profile */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <UserIcon className="h-4 w-4" /> Profil
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Username</p>
          <p className="flex items-center gap-2 text-lg font-semibold">
            <AtSign className="h-4 w-4 text-muted-foreground" />
            {profile?.username || "—"}
            <Lock className="h-3.5 w-3.5 text-muted-foreground" />
          </p>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Anzeigename</p>
          <p className="text-lg font-semibold">{profile?.display_name || "—"}</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="name">
            Anzeigename ändern
            <span className="ml-1 text-xs text-muted-foreground">
              {canChangeName ? "(nur einmal möglich)" : "(bereits geändert)"}
            </span>
          </Label>
          <div className="flex gap-2">
            <Input
              id="name"
              placeholder="Neuer Anzeigename"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              disabled={!canChangeName}
            />
            <Button onClick={saveName} disabled={savingName || !displayName.trim() || !canChangeName}>
              Speichern
            </Button>
          </div>
        </div>
      </section>

      {/* Email */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Mail className="h-4 w-4" /> E-Mail
        </div>
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">Deine E-Mail (nicht änderbar)</p>
          <p className="flex items-center gap-2 text-lg font-semibold">
            {profile?.email || "—"}
            <Lock className="h-3.5 w-3.5 text-muted-foreground" />
          </p>
          {profile?.email_confirmed_at ? (
            <p className="text-xs text-emerald-400">✓ Verifiziert</p>
          ) : (
            <p className="text-xs text-amber-400">Nicht verifiziert</p>
          )}
        </div>
        {!profile?.email_confirmed_at && (
          <Button variant="outline" onClick={verifyEmail} className="w-full">
            E-Mail verifizieren
          </Button>
        )}
      </section>

      {/* Password & 2FA */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Lock className="h-4 w-4" /> Passwort
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-secondary/40 p-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <div>
              <p className="text-sm font-medium">Zwei-Faktor per E-Mail</p>
              <p className="text-xs text-muted-foreground">Bestätigung beim Passwortwechsel</p>
            </div>
          </div>
          <Switch checked={twoFa} disabled={savingTwoFa} onCheckedChange={toggleTwoFa} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="pw">Neues Passwort</Label>
          <Input id="pw" type="password" placeholder="Mindestens 6 Zeichen" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw2">Passwort bestätigen</Label>
          <Input id="pw2" type="password" placeholder="Wiederholen" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button onClick={changePassword} disabled={savingPw || !newPassword} className="flex-1">Passwort ändern</Button>
          <Button onClick={sendResetEmail} variant="outline" className="flex-1">Reset-Link per E-Mail</Button>
        </div>
      </section>

      {/* Sign out */}
      <section className="glass-strong rounded-3xl p-6">
        <Button onClick={signOut} variant="outline" className="w-full">
          <LogOut className="mr-2 h-4 w-4" /> Abmelden
        </Button>
      </section>

      {/* Delete account */}
      <section className="space-y-3 rounded-3xl border border-destructive/40 bg-destructive/5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-destructive">
          <AlertTriangle className="h-4 w-4" /> Gefahrenzone
        </div>
        <p className="text-xs text-muted-foreground">
          Wenn du deinen Account löschst, werden alle deine Daten (Trades, Accounts, Nachrichten, Ziele) unwiderruflich entfernt.
        </p>
        <Button variant="destructive" onClick={() => setDeleteOpen(true)} className="w-full">
          <Trash2 className="mr-2 h-4 w-4" /> Account löschen
        </Button>
      </section>

      {deleteOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !deleting && setDeleteOpen(false)}
        >
          <div
            className="glass-strong w-full max-w-md space-y-4 rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-lg font-bold">Account wirklich löschen?</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Diese Aktion ist <strong>endgültig</strong> und kann nicht rückgängig gemacht werden.
            </p>

            <label className="flex items-start gap-3 rounded-2xl bg-secondary/40 p-3">
              <input
                type="checkbox"
                checked={accept1}
                onChange={(e) => setAccept1(e.target.checked)}
                className="mt-1 h-4 w-4 accent-destructive"
              />
              <span className="text-xs">
                Ich verstehe, dass alle meine Trades, Accounts und Statistiken dauerhaft gelöscht werden.
              </span>
            </label>
            <label className="flex items-start gap-3 rounded-2xl bg-secondary/40 p-3">
              <input
                type="checkbox"
                checked={accept2}
                onChange={(e) => setAccept2(e.target.checked)}
                className="mt-1 h-4 w-4 accent-destructive"
              />
              <span className="text-xs">
                Ich verstehe, dass alle meine Community-Nachrichten und Mitgliedschaften gelöscht werden.
              </span>
            </label>

            <div className="space-y-2">
              <Label htmlFor="confirm">Tippe <strong>LÖSCHEN</strong> zur Bestätigung</Label>
              <Input
                id="confirm"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="LÖSCHEN"
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setDeleteOpen(false)}
                disabled={deleting}
              >
                Abbrechen
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={deleteAccount}
                disabled={deleting || !accept1 || !accept2 || confirmText !== "LÖSCHEN"}
              >
                {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Endgültig löschen"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
