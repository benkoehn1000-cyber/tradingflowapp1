import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { SwipeConfirm } from "@/components/SwipeConfirm";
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
  CheckCircle2,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({ component: SettingsPage });

type OtpPurpose = "verify_email" | "enable_2fa" | "change_password";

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
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accept1, setAccept1] = useState(false);
  const [accept2, setAccept2] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteStep, setDeleteStep] = useState<"accept" | "code" | "final">("accept");
  const [deleteOtp, setDeleteOtp] = useState("");
  const [deleteCodeVerified, setDeleteCodeVerified] = useState(false);
  const [deleteOtpSending, setDeleteOtpSending] = useState(false);
  const [deleteOtpVerifying, setDeleteOtpVerifying] = useState(false);

  // OTP modal state
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);

  const nameChanges = profile?.display_name_change_count ?? 0;
  const canChangeName = nameChanges < 1;
  const twoFa = profile?.two_factor_email_enabled ?? false;
  const emailVerified = !!profile?.email_confirmed_at;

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

  const startOtp = async (purpose: OtpPurpose) => {
    if (!profile?.email) return;
    if (purpose === "change_password") {
      if (newPassword.length < 6) return toast.error("Mindestens 6 Zeichen");
      if (newPassword !== confirmPassword) return toast.error("Passwörter stimmen nicht überein");
    }
    setOtpSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: profile.email,
      options: { shouldCreateUser: false },
    });
    setOtpSending(false);
    if (error) return toast.error(error.message);
    setOtpPurpose(purpose);
    setOtpCode("");
    toast.success("6-stelliger Code an " + profile.email + " gesendet");
  };

  const verifyOtp = async () => {
    if (otpCode.length !== 6 || !profile?.email || !otpPurpose) return;
    setOtpLoading(true);
    const { error } = await supabase.auth.verifyOtp({
      email: profile.email,
      token: otpCode,
      type: "email",
    });
    if (error) {
      setOtpLoading(false);
      return toast.error("Ungültiger Code");
    }

    try {
      if (otpPurpose === "enable_2fa") {
        await supabase
          .from("profiles")
          .update({ two_factor_email_enabled: true })
          .eq("id", profile.id);
        toast.success("Zwei-Faktor aktiviert");
      } else if (otpPurpose === "change_password") {
        const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
        if (pwErr) throw pwErr;
        setNewPassword("");
        setConfirmPassword("");
        toast.success("Passwort geändert");
      } else if (otpPurpose === "verify_email") {
        toast.success("E-Mail verifiziert");
      }
      qc.invalidateQueries({ queryKey: ["profile", "me"] });
      setOtpPurpose(null);
      setOtpCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fehler");
    } finally {
      setOtpLoading(false);
    }
  };

  const disable2fa = async () => {
    if (!profile?.id) return;
    const { error } = await supabase
      .from("profiles")
      .update({ two_factor_email_enabled: false })
      .eq("id", profile.id);
    if (error) return toast.error(error.message);
    toast.success("Zwei-Faktor deaktiviert");
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
  };




  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login" });
  };

  const openDelete = () => {
    setDeleteOpen(true);
    setDeleteStep("accept");
    setAccept1(false);
    setAccept2(false);
    setDeleteOtp("");
    setDeleteCodeVerified(false);
  };

  const sendDeleteCode = async () => {
    if (!profile?.email) return;
    if (!accept1 || !accept2) {
      toast.error("Bitte beide Bedingungen akzeptieren");
      return;
    }
    setDeleteOtpSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: profile.email,
      options: { shouldCreateUser: false },
    });
    setDeleteOtpSending(false);
    if (error) {
      toast.error(error.message);
      throw error;
    }
    toast.success("Code an " + profile.email + " gesendet");
    setDeleteStep("code");
  };

  const verifyDeleteCode = async () => {
    if (deleteOtp.length !== 6 || !profile?.email) return;
    setDeleteOtpVerifying(true);
    const { error } = await supabase.auth.verifyOtp({
      email: profile.email,
      token: deleteOtp,
      type: "email",
    });
    setDeleteOtpVerifying(false);
    if (error) return toast.error("Ungültiger Code");
    setDeleteCodeVerified(true);
    setDeleteStep("final");
    toast.success("Code bestätigt");
  };

  const deleteAccount = async () => {
    if (!deleteCodeVerified) return toast.error("Bitte zuerst Code bestätigen");
    setDeleting(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setDeleting(false);
      toast.error(error.message);
      throw error;
    }
    await supabase.auth.signOut();
    toast.success("Account gelöscht");
    navigate({ to: "/login" });
  };

  const otpTitle =
    otpPurpose === "verify_email"
      ? "E-Mail verifizieren"
      : otpPurpose === "enable_2fa"
        ? "Zwei-Faktor aktivieren"
        : "Passwort ändern";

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
          {emailVerified ? (
            <p className="flex items-center gap-1 text-xs text-emerald-400">
              <CheckCircle2 className="h-3 w-3" /> Verifiziert
            </p>
          ) : (
            <p className="text-xs text-amber-400">Nicht verifiziert</p>
          )}
        </div>
        {!emailVerified && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">Swipe zum Bestätigen — du bekommst einen 6-stelligen Code per E-Mail.</p>
            <SwipeConfirm
              label="→ Swipe um Code anzufordern"
              confirmedLabel="Code gesendet"
              loading={otpSending && otpPurpose === null}
              onConfirm={async () => { await startOtp("verify_email"); }}
            />
          </div>
        )}
      </section>

      {/* 2FA */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <ShieldCheck className="h-4 w-4" /> Zwei-Faktor (E-Mail)
        </div>
        {twoFa ? (
          <>
            <p className="flex items-center gap-1 text-sm text-emerald-400">
              <CheckCircle2 className="h-4 w-4" /> Aktiviert — du bekommst bei jedem Login einen Code per E-Mail.
            </p>
            <Button variant="outline" onClick={disable2fa} className="w-full">
              Deaktivieren
            </Button>
          </>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">
              Schütze deinen Account: bei jedem Login wird ein 6-stelliger Code per E-Mail verlangt.
            </p>
            <SwipeConfirm
              label="→ Swipe um zu aktivieren"
              confirmedLabel="Code gesendet"
              loading={otpSending}
              onConfirm={async () => { await startOtp("enable_2fa"); }}
            />
          </>
        )}
      </section>

      {/* Password */}
      <section className="glass-strong space-y-4 rounded-3xl p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
          <Lock className="h-4 w-4" /> Passwort ändern
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw">Neues Passwort</Label>
          <Input id="pw" type="password" placeholder="Mindestens 6 Zeichen" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="pw2">Passwort bestätigen</Label>
          <Input id="pw2" type="password" placeholder="Wiederholen" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
        </div>
        <SwipeConfirm
          label="→ Swipe um Code anzufordern"
          confirmedLabel="Code gesendet"
          loading={otpSending}
          disabled={!newPassword || newPassword !== confirmPassword}
          onConfirm={async () => { await startOtp("change_password"); }}
        />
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
        <Button variant="destructive" onClick={openDelete} className="w-full">
          <Trash2 className="mr-2 h-4 w-4" /> Account löschen
        </Button>
      </section>

      {/* OTP modal */}
      {otpPurpose && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !otpLoading && setOtpPurpose(null)}
        >
          <div
            className="glass-strong w-full max-w-md space-y-4 rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">{otpTitle}</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Wir haben einen 6-stelligen Code an <strong>{profile?.email}</strong> gesendet. Gib ihn unten ein.
            </p>
            <div className="flex justify-center py-2">
              <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode}>
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <InputOTPSlot key={i} index={i} />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setOtpPurpose(null)}
                disabled={otpLoading}
              >
                Abbrechen
              </Button>
              <Button
                className="flex-1"
                onClick={verifyOtp}
                disabled={otpLoading || otpCode.length !== 6}
              >
                {otpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Bestätigen"}
              </Button>
            </div>
            <button
              className="w-full text-center text-xs text-muted-foreground underline"
              onClick={() => startOtp(otpPurpose)}
              disabled={otpSending}
            >
              Code erneut senden
            </button>
          </div>
        </div>
      )}

      {/* Delete confirm — 3 steps: accept → swipe → code → final swipe */}
      {deleteOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !deleting && !deleteOtpVerifying && setDeleteOpen(false)}
        >
          <div
            className="glass-strong w-full max-w-md space-y-4 rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="text-lg font-bold">Account wirklich löschen?</h2>
            </div>

            {/* Step indicator */}
            <div className="flex gap-1">
              {(["accept", "code", "final"] as const).map((s) => (
                <div
                  key={s}
                  className={`h-1 flex-1 rounded-full ${
                    deleteStep === s
                      ? "bg-destructive"
                      : (deleteStep === "code" && s === "accept") ||
                          (deleteStep === "final" && s !== "final")
                        ? "bg-destructive/60"
                        : "bg-secondary"
                  }`}
                />
              ))}
            </div>

            {deleteStep === "accept" && (
              <>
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
                <SwipeConfirm
                  label="→ Swipe um Code anzufordern"
                  confirmedLabel="Code gesendet"
                  loading={deleteOtpSending}
                  disabled={!accept1 || !accept2}
                  onConfirm={async () => { await sendDeleteCode().catch(() => {}); }}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleteOtpSending}
                >
                  Abbrechen
                </Button>
              </>
            )}

            {deleteStep === "code" && (
              <>
                <p className="text-sm text-muted-foreground">
                  Wir haben einen 6-stelligen Code an <strong>{profile?.email}</strong> gesendet. Gib ihn ein, um fortzufahren.
                </p>
                <div className="flex justify-center py-2">
                  <InputOTP maxLength={6} value={deleteOtp} onChange={setDeleteOtp}>
                    <InputOTPGroup>
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <InputOTPSlot key={i} index={i} />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                <Button
                  variant="destructive"
                  className="w-full"
                  onClick={verifyDeleteCode}
                  disabled={deleteOtpVerifying || deleteOtp.length !== 6}
                >
                  {deleteOtpVerifying ? <Loader2 className="h-4 w-4 animate-spin" /> : "Code bestätigen"}
                </Button>
                <button
                  className="w-full text-center text-xs text-muted-foreground underline"
                  onClick={() => { sendDeleteCode().catch(() => {}); }}
                  disabled={deleteOtpSending}
                >
                  Code erneut senden
                </button>
              </>
            )}

            {deleteStep === "final" && (
              <>
                <p className="text-sm text-muted-foreground">
                  Letzter Schritt: Swipe unten, um deinen Account <strong>endgültig</strong> zu löschen.
                </p>
                <SwipeConfirm
                  label="→ Swipe um endgültig zu löschen"
                  confirmedLabel="Wird gelöscht…"
                  loading={deleting}
                  onConfirm={async () => { await deleteAccount().catch(() => {}); }}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleting}
                >
                  Abbrechen
                </Button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
