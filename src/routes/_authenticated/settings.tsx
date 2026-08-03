import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { resolveAuthOtpCode } from "@/lib/auth-otp.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "sonner";
import { setAppLanguage, getAppLanguage } from "@/i18n";
import { SUPPORTED_LANGUAGES, type Lang } from "@/i18n/countries";
import { Globe } from "lucide-react";
import {
  User as UserIcon,
  Mail,
  Lock,
  LogOut,
  
  ShieldCheck,
  AtSign,
  AlertTriangle,
  Trash2,
  Loader2,
  CheckCircle2,
  ChevronRight,
  Pencil,
  Camera,
  ScanFace,
  Bell,
  Download,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";

import { useResendCooldown } from "@/hooks/use-resend-cooldown";
import { CONSENT_KEYS, getConsent, setConsent, type ConsentKey, type ConsentState } from "@/lib/consent";
import { downloadUserDataExport } from "@/lib/data-export";

export const Route = createFileRoute("/_authenticated/settings")({
  component: SettingsPage,
  validateSearch: (search: Record<string, unknown>) => ({
    tab: (search.tab === "security" || search.tab === "session" || search.tab === "privacy"
      ? search.tab
      : "account") as "account" | "security" | "privacy" | "session",
  }),
});

type OtpPurpose = "verify_email" | "enable_2fa" | "change_password";

function SettingsPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const resolveOtp = useServerFn(resolveAuthOtpCode);
  const qc = useQueryClient();
  const { tab: tabParam } = Route.useSearch();
  const [currentLang, setCurrentLang] = useState<Lang>(getAppLanguage());
  const [langOpen, setLangOpen] = useState(false);
  const [consent, setConsentState] = useState<ConsentState>(() => getConsent());
  const [exporting, setExporting] = useState(false);

  const setConsentValue = (key: ConsentKey, value: boolean) => {
    setConsentState(setConsent({ [key]: value }));
  };

  const handleExport = async () => {
    setExporting(true);
    toast.loading(t("legal.exportRunning"), { id: "data-export" });
    try {
      await downloadUserDataExport();
      toast.success(t("legal.exportDone"), { id: "data-export" });
    } catch {
      toast.error(t("legal.exportFailed"), { id: "data-export" });
    } finally {
      setExporting(false);
    }
  };
  const [tab, setTabState] = useState<"account" | "security" | "privacy" | "session">(tabParam);

  // Local preference toggles (persisted in localStorage)
  const [faceIdEnabled, setFaceIdEnabled] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("pref:faceId") === "1";
  });
  const [emailNotifications, setEmailNotifications] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("pref:notifyEmail") !== "0";
  });
  const [pushNotifications, setPushNotifications] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("pref:notifyPush") !== "0";
  });

  const toggleFaceId = (v: boolean) => {
    setFaceIdEnabled(v);
    localStorage.setItem("pref:faceId", v ? "1" : "0");
    toast.success(v ? "Face ID enabled" : "Face ID disabled");
  };
  const toggleEmailNotifications = (v: boolean) => {
    setEmailNotifications(v);
    localStorage.setItem("pref:notifyEmail", v ? "1" : "0");
  };
  const togglePushNotifications = (v: boolean) => {
    setPushNotifications(v);
    localStorage.setItem("pref:notifyPush", v ? "1" : "0");
  };

  // Keep local tab in sync with URL search param when navigating from profile menu
  useEffect(() => {
    setTabState(tabParam);
  }, [tabParam]);

  const setTab = (next: "account" | "security" | "privacy" | "session") => {
    setTabState(next);
    navigate({ to: "/settings", search: { tab: next } });
  };

  const { data: profile } = useQuery({
    queryKey: ["profile", "me"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      return { ...data, email: user.email, email_confirmed_at: user.email_confirmed_at } as any;
    },
  });

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Delete account state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [accept1, setAccept1] = useState(false);
  const [accept2, setAccept2] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteStep, setDeleteStep] = useState<"confirm" | "code">("confirm");
  const [deleteOtp, setDeleteOtp] = useState("");
  const [deleteOtpSending, setDeleteOtpSending] = useState(false);
  const [deleteOtpVerifying, setDeleteOtpVerifying] = useState(false);

  // OTP modal state
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const otpResendCooldown = useResendCooldown(60);
  const deleteResendCooldown = useResendCooldown(60);

  // Display name edit
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState("");
  const [savingName, setSavingName] = useState(false);

  // Avatar upload
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = { current: null as HTMLInputElement | null };

  const openEditName = () => {
    setNewDisplayName(profile?.display_name ?? "");
    setEditNameOpen(true);
  };

  const saveDisplayName = async () => {
    const value = newDisplayName.trim();
    if (value.length < 2 || value.length > 40) {
      return toast.error("Display name must be 2–40 characters");
    }
    if (value === (profile?.display_name ?? "")) {
      setEditNameOpen(false);
      return;
    }
    setSavingName(true);
    try {
      const { data: bad, error: rpcErr } = await supabase.rpc("contains_banned_word", {
        _text: value,
      });
      if (rpcErr) throw rpcErr;
      if (bad === true) {
        setSavingName(false);
        return toast.error("This name contains words that aren't allowed");
      }
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase
        .from("profiles")
        .update({ display_name: value })
        .eq("id", user.id);
      if (error) throw error;
      toast.success("Display name updated");
      setEditNameOpen(false);
      qc.invalidateQueries({ queryKey: ["profile", "me"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update name");
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be under 5 MB");
      return;
    }
    setUploadingAvatar(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      const { uploadChatMedia } = await import("@/hooks/use-community");
      const signedUrl = await uploadChatMedia({ file, userId: user.id, scope: "avatars" });
      const { error: dbErr } = await supabase
        .from("profiles")
        .update({ avatar_url: signedUrl })
        .eq("id", user.id);
      if (dbErr) throw dbErr;
      toast.success("Profile picture updated");
      qc.invalidateQueries({ queryKey: ["profile", "me"] });
      qc.invalidateQueries({ queryKey: ["profile", "avatar"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  const twoFa = profile?.two_factor_email_enabled ?? false;
  const emailVerified = !!profile?.email_confirmed_at;

  const startOtp = async (purpose: OtpPurpose) => {
    if (!profile?.email) return;
    if (purpose === "change_password") {
      if (newPassword.length < 6) return toast.error("At least 6 characters");
      if (newPassword !== confirmPassword) return toast.error("Passwords don't match");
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
    otpResendCooldown.start();
    toast.success("6-digit code sent to " + profile.email);
  };

  const verifyOtp = async () => {
    if (otpCode.length !== 6 || !profile?.email || !otpPurpose) return;
    setOtpLoading(true);
    let resolvedToken = otpCode;
    try {
      const resolved = await resolveOtp({ data: { email: profile.email, token: otpCode } });
      resolvedToken = resolved.token;
    } catch {
      setOtpLoading(false);
      return toast.error("Invalid code");
    }
    const { error } = await supabase.auth.verifyOtp({
      email: profile.email,
      token: resolvedToken,
      type: "email",
    });
    if (error) {
      setOtpLoading(false);
      return toast.error("Invalid code");
    }

    try {
      if (otpPurpose === "enable_2fa") {
        await supabase
          .from("profiles")
          .update({ two_factor_email_enabled: true })
          .eq("id", profile.id);
        toast.success("Two-factor enabled");
      } else if (otpPurpose === "change_password") {
        const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
        if (pwErr) throw pwErr;
        setNewPassword("");
        setConfirmPassword("");
        toast.success("Password changed");
      } else if (otpPurpose === "verify_email") {
        toast.success("Email verified");
      }
      qc.invalidateQueries({ queryKey: ["profile", "me"] });
      setOtpPurpose(null);
      setOtpCode("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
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
    toast.success("Two-factor disabled");
    qc.invalidateQueries({ queryKey: ["profile", "me"] });
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/login", search: { redirect: undefined } });
  };


  const openDelete = () => {
    setDeleteOpen(true);
    setDeleteStep("confirm");
    setAccept1(false);
    setAccept2(false);
    setDeleteOtp("");
  };

  const sendDeleteCode = async () => {
    if (!profile?.email) return;
    setDeleteOtpSending(true);
    const { error } = await supabase.auth.signInWithOtp({
      email: profile.email,
      options: { shouldCreateUser: false },
    });
    setDeleteOtpSending(false);
    if (error) return toast.error(error.message);
    deleteResendCooldown.start();
    toast.success("Code sent to " + profile.email);
    setDeleteStep("code");
  };

  const confirmDelete = async () => {
    if (deleteOtp.length !== 6 || !profile?.email) return;
    setDeleteOtpVerifying(true);
    let resolvedToken = deleteOtp;
    try {
      const resolved = await resolveOtp({ data: { email: profile.email, token: deleteOtp } });
      resolvedToken = resolved.token;
    } catch {
      setDeleteOtpVerifying(false);
      return toast.error("Invalid code");
    }
    const { error: otpError } = await supabase.auth.verifyOtp({
      email: profile.email,
      token: resolvedToken,
      type: "email",
    });
    if (otpError) {
      setDeleteOtpVerifying(false);
      return toast.error("Invalid code");
    }
    setDeleteOtpVerifying(false);
    setDeleting(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) {
      setDeleting(false);
      return toast.error(error.message);
    }
    await supabase.auth.signOut();
    toast.success("Account deleted");
    navigate({ to: "/login", search: { redirect: undefined } });
  };

  const otpTitle =
    otpPurpose === "verify_email"
      ? t("settings.otpTitleVerify")
      : otpPurpose === "enable_2fa"
        ? t("settings.otpTitle2fa")
        : t("settings.otpTitlePassword");

  const handleLanguageChange = (lang: Lang) => {
    setAppLanguage(lang);
    setCurrentLang(lang);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 pb-32 pt-10 md:pl-72">
      {/* Header */}
      <header className="space-y-1">
        <h1 className="text-4xl font-bold tracking-tight">{t("settings.title")}</h1>
        <p className="text-sm text-muted-foreground">{t("settings.subtitle")}</p>
      </header>

      {/* Tabs */}
      <div className="glass-strong sticky top-2 z-10 flex gap-1 rounded-2xl p-1">
        {(
          [
            { id: "account", label: t("settings.account") || "Account" },
            { id: "security", label: t("settings.security") || "Security" },
            { id: "privacy", label: t("legal.privacySettings") },
            { id: "session", label: t("settings.session") || "Session" },
          ] as const
        ).map((it) => (
          <button
            key={it.id}
            onClick={() => setTab(it.id)}
            className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition ${
              tab === it.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {it.label}
          </button>
        ))}
      </div>

      {/* Account */}
      {tab === "account" && (
        <>
          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("settings.account")}
            </h2>

            <input
              ref={(el) => {
                avatarInputRef.current = el;
              }}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleAvatarChange}
            />
            <div className="flex items-stretch gap-3">
              <button
                onClick={() => avatarInputRef.current?.click()}
                className="group relative shrink-0 self-center outline-none"
                aria-label="Change profile picture"
              >
                {profile?.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt="Profile"
                    className="h-16 w-16 rounded-full object-cover ring-2 ring-border transition group-hover:ring-primary/50"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/15 ring-2 ring-border transition group-hover:ring-primary/50">
                    <UserIcon className="h-7 w-7 text-primary" />
                  </div>
                )}
                {uploadingAvatar && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                    <Loader2 className="h-5 w-5 animate-spin text-white" />
                  </div>
                )}
                <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                  <Camera className="h-3 w-3" />
                </div>
              </button>
              <div className="glass-strong flex-1 min-w-0 divide-y divide-border/40 overflow-hidden rounded-2xl">
                <Row
                  icon={<UserIcon className="h-4 w-4" />}
                  label={t("settings.displayName")}
                  value={profile?.display_name || "—"}
                  trailing={
                    <button
                      onClick={openEditName}
                      className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-muted-foreground transition hover:text-foreground"
                      aria-label="Edit display name"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  }
                />
                <Row
                  icon={<AtSign className="h-4 w-4" />}
                  label={t("settings.username")}
                  value={profile?.username || "—"}
                  locked
                />
              </div>
            </div>
            <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-2xl">
              <Row
                icon={<Mail className="h-4 w-4" />}
                label={t("settings.email")}
                value={profile?.email || "—"}
                locked
                trailing={
                  emailVerified ? (
                    <span className="flex items-center gap-1 text-xs text-emerald-400">
                      <CheckCircle2 className="h-3 w-3" /> {t("settings.verified")}
                    </span>
                  ) : (
                    <span className="text-xs text-amber-400">{t("settings.notVerified")}</span>
                  )
                }
              />
            </div>
            {!emailVerified && twoFa && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => startOtp("verify_email")}
                disabled={otpSending}
              >
                {otpSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("settings.verifyEmail")
                )}
              </Button>
            )}
          </section>

          {/* Notifications */}
          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("settings.notifications") || "Notifications"}
            </h2>
            <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-2xl">
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-xl bg-primary/15 p-2">
                    <Mail className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {t("settings.emailNotifications") || "Email notifications"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.emailNotificationsDesc") || "Receive updates via email"}
                    </p>
                  </div>
                </div>
                <Switch checked={emailNotifications} onCheckedChange={toggleEmailNotifications} />
              </div>
              <div className="flex items-center justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="rounded-xl bg-primary/15 p-2">
                    <Bell className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">
                      {t("settings.pushNotifications") || "Push notifications"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("settings.pushNotificationsDesc") || "Receive updates on this device"}
                    </p>
                  </div>
                </div>
                <Switch checked={pushNotifications} onCheckedChange={togglePushNotifications} />
              </div>
            </div>
          </section>

          {/* Language */}
          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("settings.language")}
            </h2>
            <div className="glass-strong overflow-hidden rounded-2xl">
              <button
                onClick={() => setLangOpen((v) => !v)}
                className="flex w-full items-center gap-3 px-5 py-4 text-left transition hover:bg-secondary/30"
              >
                <div className="rounded-xl bg-primary/15 p-2">
                  <Globe className="h-4 w-4 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{t("settings.language")}</p>
                  <p className="text-xs text-muted-foreground">{t("settings.languageDesc")}</p>
                </div>
                <span className="flex shrink-0 items-center gap-2 rounded-full bg-secondary px-3 py-1 text-sm">
                  <span className="text-base leading-none">
                    {SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.flag}
                  </span>
                  <span className="font-medium">
                    {SUPPORTED_LANGUAGES.find((l) => l.code === currentLang)?.label}
                  </span>
                </span>
                <ChevronRight
                  className={`h-4 w-4 shrink-0 opacity-60 transition-transform ${langOpen ? "rotate-90" : ""}`}
                />
              </button>
              {langOpen && (
                <div className="grid grid-cols-2 gap-2 border-t border-border/40 p-4 sm:grid-cols-3">
                  {SUPPORTED_LANGUAGES.filter((l) => l.code !== currentLang).map((l) => (
                    <button
                      key={l.code}
                      onClick={() => {
                        handleLanguageChange(l.code);
                        setLangOpen(false);
                      }}
                      className="flex items-center gap-2 rounded-xl border border-border bg-secondary/40 px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all active:scale-[0.98] hover:border-primary/60 hover:text-foreground"
                    >
                      <span className="text-lg leading-none">{l.flag}</span>
                      <span>{l.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* Security */}
      {tab === "security" && (
        <section className="space-y-3">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("settings.security")}
          </h2>

          <div className="glass-strong rounded-2xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-primary/15 p-2">
                  <ScanFace className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{t("settings.faceId") || "Face ID"}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("settings.faceIdDesc") || "Unlock the app with Face ID"}
                  </p>
                </div>
              </div>
              <Switch checked={faceIdEnabled} onCheckedChange={toggleFaceId} />
            </div>
          </div>

          <div className="glass-strong space-y-3 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-primary/15 p-2">
                  <ShieldCheck className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-semibold">{t("settings.twoFa")}</p>
                  <p className="text-xs text-muted-foreground">
                    {twoFa ? t("settings.twoFaOn") : t("settings.twoFaOff")}
                  </p>
                </div>
              </div>
              {twoFa ? (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" /> {t("common.on")}
                </span>
              ) : (
                <span className="shrink-0 rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-muted-foreground">
                  {t("common.off")}
                </span>
              )}
            </div>
            {twoFa ? (
              <Button variant="outline" onClick={disable2fa} className="w-full">
                {t("settings.disable2fa")}
              </Button>
            ) : (
              <Button
                onClick={() => startOtp("enable_2fa")}
                disabled={otpSending}
                className="w-full"
              >
                {otpSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("settings.enable2fa")
                )}
              </Button>
            )}
          </div>

          <div className="glass-strong space-y-4 rounded-2xl p-5">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-primary/15 p-2">
                <Lock className="h-4 w-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-semibold">{t("settings.changePassword")}</p>
                <p className="text-xs text-muted-foreground">{t("settings.changePasswordDesc")}</p>
              </div>
            </div>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="pw" className="text-xs text-muted-foreground">
                  {t("settings.newPassword")}
                </Label>
                <Input
                  id="pw"
                  type={showPassword ? "text" : "password"}
                  placeholder={t("settings.newPasswordPh")}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw2" className="text-xs text-muted-foreground">
                  {t("settings.confirmPassword")}
                </Label>
                <Input
                  id="pw2"
                  type={showPassword ? "text" : "password"}
                  placeholder={t("settings.confirmPasswordPh")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox
                  checked={showPassword}
                  onCheckedChange={(v) => setShowPassword(v === true)}
                />
                {t("settings.showPassword")}
              </label>
              <Button
                onClick={() => startOtp("change_password")}
                disabled={
                  otpSending ||
                  !newPassword ||
                  newPassword.length < 6 ||
                  newPassword !== confirmPassword
                }
                className="w-full"
              >
                {otpSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  t("settings.updatePassword")
                )}
              </Button>
            </div>
          </div>
        </section>
      )}

      {/* Privacy & legal */}
      {tab === "privacy" && (
        <>
          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("legal.consent")}
            </h2>
            <p className="px-1 text-xs text-muted-foreground">{t("legal.consentIntro")}</p>
            <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-2xl">
              {CONSENT_KEYS.map((key) => (
                <div key={key} className="flex items-start justify-between gap-4 px-5 py-4">
                  <div>
                    <p className="text-sm font-semibold">
                      {key === "analytics"
                        ? t("legal.consentAnalytics")
                        : key === "personalization"
                          ? t("legal.consentPersonalization")
                          : key === "marketing"
                            ? t("legal.consentMarketing")
                            : t("legal.consentCrash")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {key === "analytics"
                        ? t("legal.consentAnalyticsDesc")
                        : key === "personalization"
                          ? t("legal.consentPersonalizationDesc")
                          : key === "marketing"
                            ? t("legal.consentMarketingDesc")
                            : t("legal.consentCrashDesc")}
                    </p>
                  </div>
                  <Switch
                    checked={consent[key]}
                    onCheckedChange={(v) => setConsentValue(key, v)}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("legal.dataExport")}
            </h2>
            <div className="glass-strong rounded-2xl p-5">
              <p className="mb-3 text-xs text-muted-foreground">{t("legal.dataExportDesc")}</p>
              <Button onClick={handleExport} disabled={exporting} className="w-full">
                {exporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Download className="mr-2 h-4 w-4" />
                )}
                {t("legal.dataExport")}
              </Button>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t("legal.legalAndPrivacy")}
            </h2>
            <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-2xl">
              {(
                [
                  { to: "/legal/privacy", label: t("legal.privacy") },
                  { to: "/legal/terms", label: t("legal.terms") },
                  { to: "/legal/imprint", label: t("legal.imprint") },
                  { to: "/legal/third-party", label: t("legal.thirdParty") },
                  { to: "/legal/permissions", label: t("legal.permissions") },
                  { to: "/legal/contact", label: t("legal.contact") },
                  { to: "/legal/about", label: t("legal.about") },
                ] as const
              ).map((it) => (
                <Link
                  key={it.to}
                  to={it.to}
                  className="flex items-center justify-between px-5 py-4 text-sm font-semibold transition hover:bg-secondary/50"
                >
                  {it.label}
                  <ChevronRight className="h-4 w-4 opacity-60" />
                </Link>
              ))}
            </div>
            <p className="px-2 text-center text-[11px] text-amber-400">{t("legal.riskWarning")}</p>
          </section>
        </>
      )}

      {/* Session */}
      {tab === "session" && (
        <section className="space-y-3">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("settings.session")}
          </h2>
          <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-2xl">
            <button
              onClick={signOut}
              className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold transition hover:bg-secondary/50"
            >
              <span className="flex items-center gap-3">
                <LogOut className="h-4 w-4 text-primary" /> {t("settings.signOut")}
              </span>
              <ChevronRight className="h-4 w-4 opacity-60" />
            </button>
            <button
              onClick={openDelete}
              className="flex w-full items-center justify-between px-5 py-4 text-sm font-semibold text-destructive transition hover:bg-destructive/10"
            >
              <span className="flex items-center gap-3">
                <Trash2 className="h-4 w-4" /> {t("settings.deleteAccount")}
              </span>
              <ChevronRight className="h-4 w-4 opacity-60" />
            </button>

          </div>
        </section>
      )}

      {/* Delete account */}
      {tab === "session" && (
        <section className="space-y-3">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-destructive/80">
            {t("settings.dangerZone")}
          </h2>
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 text-center">
            <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-destructive/15">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <p className="mb-4 text-sm text-muted-foreground">{t("settings.deleteWarning")}</p>
            <Button variant="destructive" onClick={openDelete} className="w-full">
              <Trash2 className="mr-2 h-4 w-4" /> {t("settings.deleteAccount")}
            </Button>
          </div>
        </section>
      )}

      {/* Edit display name modal */}
      {editNameOpen && (
        <Modal onClose={() => !savingName && setEditNameOpen(false)}>
          <div className="flex items-center gap-2">
            <UserIcon className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">{t("settings.displayName")}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Pick any name you like. Names don't have to be unique, but offensive language isn't
            allowed.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="dn" className="text-xs text-muted-foreground">
              {t("settings.displayName")}
            </Label>
            <Input
              id="dn"
              value={newDisplayName}
              onChange={(e) => setNewDisplayName(e.target.value)}
              maxLength={40}
              autoFocus
            />
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setEditNameOpen(false)}
              disabled={savingName}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={saveDisplayName}
              disabled={savingName || newDisplayName.trim().length < 2}
            >
              {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </div>
        </Modal>
      )}

      {/* OTP modal */}
      {otpPurpose && (
        <Modal onClose={() => !otpLoading && setOtpPurpose(null)}>
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">{otpTitle}</h2>
          </div>
          <p className="text-sm text-muted-foreground">
            {t("settings.otpSent", { email: profile?.email })}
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
              {t("common.cancel")}
            </Button>
            <Button
              className="flex-1"
              onClick={verifyOtp}
              disabled={otpLoading || otpCode.length !== 6}
            >
              {otpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("common.confirm")}
            </Button>
          </div>
          <button
            className="w-full text-center text-xs text-muted-foreground underline disabled:no-underline disabled:opacity-60"
            onClick={() => !otpResendCooldown.isCoolingDown && startOtp(otpPurpose)}
            disabled={otpSending || otpResendCooldown.isCoolingDown}
          >
            {otpResendCooldown.isCoolingDown
              ? `${t("settings.resendCode")} (${otpResendCooldown.remaining}s)`
              : t("settings.resendCode")}
          </button>
        </Modal>
      )}

      {/* Delete account modal */}
      {deleteOpen && (
        <Modal onClose={() => !deleting && !deleteOtpVerifying && setDeleteOpen(false)}>
          <div className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-5 w-5" />
            <h2 className="text-lg font-bold">{t("settings.deleteAccount")}</h2>
          </div>

          <div className="flex gap-1">
            {(["confirm", "code"] as const).map((s) => (
              <div
                key={s}
                className={`h-1 flex-1 rounded-full ${
                  deleteStep === s
                    ? "bg-destructive"
                    : deleteStep === "code" && s === "confirm"
                      ? "bg-destructive/60"
                      : "bg-secondary"
                }`}
              />
            ))}
          </div>

          {deleteStep === "confirm" && (
            <>
              <p className="text-sm text-muted-foreground">{t("settings.deletePermanent")}</p>
              <div className="space-y-3 rounded-2xl bg-secondary/40 p-4">
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <Checkbox
                    checked={accept1}
                    onCheckedChange={(v) => setAccept1(v === true)}
                    className="mt-0.5"
                  />
                  <span>{t("settings.deleteAccept1")}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-3 text-sm">
                  <Checkbox
                    checked={accept2}
                    onCheckedChange={(v) => setAccept2(v === true)}
                    className="mt-0.5"
                  />
                  <span>{t("settings.deleteAccept2")}</span>
                </label>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setDeleteOpen(false)}
                  disabled={deleteOtpSending}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={sendDeleteCode}
                  disabled={!accept1 || !accept2 || deleteOtpSending}
                >
                  {deleteOtpSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    t("common.continue")
                  )}
                </Button>
              </div>
            </>
          )}

          {deleteStep === "code" && (
            <>
              <p className="text-sm text-muted-foreground">
                {t("settings.codeSentTo", { email: profile?.email })}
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
                onClick={confirmDelete}
                disabled={deleteOtpVerifying || deleting || deleteOtp.length !== 6}
              >
                {deleting || deleteOtpVerifying ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <>
                    <Trash2 className="mr-2 h-4 w-4" /> {t("settings.deletePermanently")}
                  </>
                )}
              </Button>
              <button
                className="w-full text-center text-xs text-muted-foreground underline disabled:no-underline disabled:opacity-60"
                onClick={() => !deleteResendCooldown.isCoolingDown && sendDeleteCode()}
                disabled={deleteOtpSending || deleteResendCooldown.isCoolingDown}
              >
                {deleteResendCooldown.isCoolingDown
                  ? `${t("settings.resendCode")} (${deleteResendCooldown.remaining}s)`
                  : t("settings.resendCode")}
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

function Row({
  icon,
  label,
  value,
  locked,
  trailing,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  locked?: boolean;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="text-muted-foreground">{icon}</div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-sm font-semibold">{value}</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {trailing}
        {locked && <Lock className="h-3.5 w-3.5 text-muted-foreground" />}
      </div>
    </div>
  );
}

function Modal({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-strong w-full max-w-md space-y-4 rounded-3xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}
