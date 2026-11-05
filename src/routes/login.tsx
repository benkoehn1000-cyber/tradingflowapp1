import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { resolveAuthOtpCode } from "@/lib/auth-otp.functions";
import { toast } from "sonner";
import { Mail, Lock, Loader2, Eye, EyeOff } from "lucide-react";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Button } from "@/components/ui/button";
import { useResendCooldown } from "@/hooks/use-resend-cooldown";
import logoAsset from "@/assets/logo.png.asset.json";

const AUTH_REDIRECT_KEY = "tj_auth_redirect";
const LAST_ROUTE_KEY = "tj_last_route";

function normalizeRedirectTarget(target: string | null) {
  if (!target) return null;
  let path = target;
  try {
    const url = new URL(target, window.location.origin);
    if (url.origin !== window.location.origin) return null;
    path = `${url.pathname}${url.search}${url.hash}`;
  } catch {}
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    path === "/" ||
    path.startsWith("/login") ||
    path.includes("[object Object]")
  ) {
    return null;
  }
  return path;
}

function consumeRedirectTarget() {
  if (typeof window === "undefined") return "/dashboard";
  const read = (store: Storage) => {
    try {
      const target = store.getItem(AUTH_REDIRECT_KEY);
      store.removeItem(AUTH_REDIRECT_KEY);
      return target;
    } catch {
      return null;
    }
  };
  const searchTarget = new URLSearchParams(window.location.search).get("redirect");
  return (
    normalizeRedirectTarget(searchTarget) ||
    normalizeRedirectTarget(read(sessionStorage)) ||
    normalizeRedirectTarget(read(localStorage)) ||
    normalizeRedirectTarget(localStorage.getItem(LAST_ROUTE_KEY)) ||
    "/dashboard"
  );
}

async function goAfterLogin(navigate: ReturnType<typeof useNavigate>) {
  const target = consumeRedirectTarget();
  // Keep this transition inside TanStack Router. A document-level `href`
  // navigation reinitializes preview auth storage and can replace the freshly
  // persisted OAuth session with the previous signed-out broker state.
  await navigate({ to: target as "/dashboard", replace: true });
}

async function waitForVerifiedUser(timeoutMs = 8000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session) {
      const { data: userData, error } = await supabase.auth.getUser();
      if (!error && userData.user) return userData.user;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 200));
  }
  return null;
}

async function restoreOAuthSessionFromUrl() {
  if (typeof window === "undefined") return false;

  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const oauthError =
    search.get("error_description") ?? hash.get("error_description") ?? search.get("error") ?? hash.get("error");
  if (oauthError) {
    console.error("[OAuth callback error]", oauthError);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    throw new Error(decodeURIComponent(oauthError.replace(/\+/g, " ")));
  }
  const code = search.get("code");
  if (code && !search.get("access_token")) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (error) throw error;
    return true;
  }
  const accessToken = search.get("access_token") ?? hash.get("access_token");
  const refreshToken = search.get("refresh_token") ?? hash.get("refresh_token");
  if (!accessToken || !refreshToken) return false;

  const { error } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (error) throw error;

  const cleanUrl = new URL(window.location.href);
  for (const key of ["access_token", "refresh_token", "expires_in", "expires_at", "token_type", "type", "state"]) {
    cleanUrl.searchParams.delete(key);
  }
  cleanUrl.hash = "";
  window.history.replaceState(window.history.state, "", `${cleanUrl.pathname}${cleanUrl.search}`);
  return true;
}

function preserveCurrentProtectedUrl() {
  if (typeof window === "undefined") return;
  const target = `${window.location.pathname}${window.location.search}`;
  if (
    !target.startsWith("/") ||
    target.startsWith("//") ||
    target.startsWith("/login") ||
    target === "/"
  )
    return;
  try {
    sessionStorage.setItem(AUTH_REDIRECT_KEY, target);
    localStorage.setItem(AUTH_REDIRECT_KEY, target);
  } catch {}
}

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Trading Flow | App access" },
      { name: "description", content: "Access Trading Flow in the iPhone app. Discover your trading journal, chart analysis and goals." },
      { property: "og:title", content: "Trading Flow | App access" },
      { property: "og:description", content: "Access Trading Flow in the iPhone app. Discover your trading journal, chart analysis and goals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: typeof search.redirect === "string" ? search.redirect : undefined,
  }),
  component: LoginPage,
});

function PasswordField({
  placeholder,
  value,
  onChange,
  autoComplete,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: string;
}) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type={show ? "text" : "password"}
        required
        minLength={6}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        className="w-full rounded-2xl bg-secondary py-3.5 pl-11 pr-12 text-sm outline-none ring-primary/40 focus:ring-2"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? t("login.hidePassword") : t("login.showPassword")}
        aria-pressed={show}
        className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-xl text-muted-foreground transition-all hover:text-foreground active:scale-90"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const resolveOtp = useServerFn(resolveAuthOtpCode);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "apple" | null>(null);
  const [twoFaEmail, setTwoFaEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const resendCooldown = useResendCooldown(60);
  const loginCompleted = useRef(false);

  // Apple sign-in is temporarily hidden but kept re-enableable.
  const APPLE_AUTH_ENABLED = true;

  useEffect(() => {
    preserveCurrentProtectedUrl();
    let cancelled = false;
    const finishLogin = async () => {
      if (cancelled || loginCompleted.current) return;
      const user = await waitForVerifiedUser();
      if (cancelled || !user) return;
      loginCompleted.current = true;
      await goAfterLogin(navigate);
    };
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) {
        // Let the auth client finish persisting the freshly received session
        // before the protected route checks storage.
        window.setTimeout(() => void finishLogin(), 0);
      }
    });
    void (async () => {
      try {
        await restoreOAuthSessionFromUrl();
        await finishLogin();
      } catch (error) {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : "Social sign-in failed");
        }
      }
    })();
    return () => {
      cancelled = true;
      authListener.subscription.unsubscribe();
    };
  }, [navigate]);

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "signup" && password !== confirmPassword) {
      toast.error(t("login.passwordMismatch"));
      return;
    }
    setOauthLoading(null);
    setLoading(true);
    try {
      if (mode === "signup") {

        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });
        if (error) throw error;
        toast.success("Account erstellt!");
      } else {
        const { data: signInData, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        const uid = signInData.user?.id;
        if (uid) {
          const { data: prof } = await supabase
            .from("profiles")
            .select("two_factor_email_enabled")
            .eq("id", uid)
            .maybeSingle();
          if (prof?.two_factor_email_enabled) {
            await supabase.auth.signOut();
            const { error: otpErr } = await supabase.auth.signInWithOtp({
              email,
              options: { shouldCreateUser: false },
            });
            if (otpErr) throw otpErr;
            setTwoFaEmail(email);
            setOtpCode("");
            resendCooldown.start();
            toast.success("Code an " + email + " gesendet");
            setLoading(false);
            return;
          }
        }
      }
      await goAfterLogin(navigate);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  };

  const verify2fa = async () => {
    if (otpCode.length !== 6 || !twoFaEmail) return;
    setOtpLoading(true);
    try {
      const resolved = await resolveOtp({ data: { email: twoFaEmail, token: otpCode } });
      const { error } = await supabase.auth.verifyOtp({
        email: twoFaEmail,
        token: resolved.token,
        type: "email",
      });
      if (error) return toast.error("Ungültiger Code");
      setTwoFaEmail(null);
      await goAfterLogin(navigate);
    } catch {
      toast.error("Ungültiger Code");
    } finally {
      setOtpLoading(false);
    }
  };

  const resend2fa = async () => {
    if (!twoFaEmail || resendCooldown.isCoolingDown) return;
    const { error } = await supabase.auth.signInWithOtp({
      email: twoFaEmail,
      options: { shouldCreateUser: false },
    });
    if (error) return toast.error(error.message);
    resendCooldown.start();
    toast.success("Code erneut gesendet");
  };

  const handleOAuth = async (provider: "google" | "apple") => {
    preserveCurrentProtectedUrl();
    setOauthLoading(provider);
    // Safety net: if the provider popup is closed/cancelled and never resolves,
    // release the button again instead of leaving it stuck in a loading state.
    const release = () => setOauthLoading(null);
    const failSafe = window.setTimeout(release, 20000);

    const onFocus = () => window.setTimeout(release, 600);
    const onVisible = () => {
      if (document.visibilityState === "visible") window.setTimeout(release, 600);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    const cleanup = () => {
      window.clearTimeout(failSafe);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };


    try {
      const res = await lovable.auth.signInWithOAuth(provider, {
        // Always return through the public login route. It restores callback
        // tokens before any protected-route guard can reject the new session.
        redirect_uri: `${window.location.origin}/login`,
      });
      if (res.error) {
        cleanup();
        setOauthLoading(null);
        const msg = res.error.message ?? "";
        // Cancelled / closed popup is not a real error – stay silent.
        if (!/cancel|closed|abort|denied/i.test(msg)) {
          toast.error(msg || `${provider} sign-in failed`);
        }
        return;
      }
      if (!res.redirected) {
        if (!res.tokens) throw new Error(`${provider} sign-in returned no session`);
        // The integration normally stores the session. If storage hydration lost
        // that write (notably in embedded previews), restore the returned tokens.
        const { data: existing } = await supabase.auth.getSession();
        if (!existing.session) {
          const { error: sessionError } = await supabase.auth.setSession(res.tokens);
          if (sessionError) throw sessionError;
        }
        const user = await waitForVerifiedUser();
        if (!user) {
          throw new Error(`${provider} sign-in could not verify the session`);
        }
        cleanup();
        setOauthLoading(null);
        if (!loginCompleted.current) {
          loginCompleted.current = true;
          await goAfterLogin(navigate);
        }
      }
    } catch (err) {
      cleanup();
      setOauthLoading(null);
      const msg = err instanceof Error ? err.message : "";
      if (!/cancel|closed|abort|denied/i.test(msg)) {
        toast.error(msg || `${provider} sign-in failed`);
      }
    }
  };

  const handleGoogle = () => handleOAuth("google");
  const handleApple = () => handleOAuth("apple");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 py-10">
      <div className="mb-10 text-center animate-float">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl glass glow overflow-hidden">
          <img src={logoAsset.url} alt="Trading Flow" className="h-full w-full object-contain" />
        </div>
        <h1 className="text-4xl font-bold tracking-tight">
          Trading <span className="text-gradient">Flow</span>
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">AI Powered Trading Journey</p>
      </div>

      <div className="glass w-full max-w-sm rounded-3xl p-6">
        <div className="mb-5 flex rounded-2xl bg-secondary p-1 text-sm">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`flex-1 rounded-xl py-2 font-medium transition-all ${
                mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
              }`}
            >
              {m === "signin" ? t("login.signIn") : t("login.signUp")}
            </button>
          ))}
        </div>

        <form onSubmit={handleEmail} className="space-y-3">
          <div className="relative">
            <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="email"
              required
              placeholder={t("login.email")}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl bg-secondary py-3.5 pl-11 pr-4 text-sm outline-none ring-primary/40 focus:ring-2"
            />
          </div>
          <PasswordField
            placeholder={t("login.password")}
            value={password}
            onChange={setPassword}
            autoComplete="current-password"
          />
          {mode === "signup" && (
            <PasswordField
              placeholder={t("login.confirmPasswordPh")}
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98] disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signin" ? t("login.signIn") : t("login.signUp")}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          {t("login.or")}
          <div className="h-px flex-1 bg-border" />
        </div>

        <div className="space-y-2">
          <button
            onClick={handleGoogle}
            disabled={oauthLoading !== null}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-border bg-secondary/40 py-3.5 text-sm font-medium transition-all active:scale-[0.98]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {oauthLoading === "google" && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("login.google")}
          </button>
          {APPLE_AUTH_ENABLED && (
            <button
              onClick={handleApple}
              disabled={oauthLoading !== null}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-medium text-black transition-all active:scale-[0.98]"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.05 12.04c-.03-2.78 2.27-4.12 2.37-4.18-1.29-1.89-3.31-2.15-4.03-2.18-1.71-.17-3.34 1.01-4.21 1.01-.87 0-2.21-.99-3.63-.96-1.87.03-3.59 1.09-4.55 2.76-1.94 3.36-.5 8.34 1.4 11.07.92 1.34 2.02 2.84 3.45 2.79 1.39-.06 1.91-.9 3.59-.9 1.68 0 2.15.9 3.61.87 1.49-.03 2.44-1.36 3.36-2.71 1.06-1.55 1.49-3.05 1.52-3.13-.03-.01-2.91-1.12-2.94-4.44zM14.34 3.92c.76-.92 1.27-2.21 1.13-3.49-1.09.05-2.42.73-3.21 1.65-.7.81-1.31 2.12-1.15 3.37 1.22.09 2.46-.61 3.23-1.53z" />
              </svg>
              {oauthLoading === "apple" && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("login.apple")}
            </button>
          )}
        </div>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
          {t("legal.loginNotice")}
        </p>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11px] font-medium text-muted-foreground">
          <Link to="/legal/terms" className="underline underline-offset-2">
            {t("legal.terms")}
          </Link>
          <Link to="/legal/privacy" className="underline underline-offset-2">
            {t("legal.privacy")}
          </Link>
          <Link to="/legal/imprint" className="underline underline-offset-2">
            {t("legal.imprint")}
          </Link>
        </div>
        <div className="mt-2 flex items-center justify-center text-[11px] font-medium text-muted-foreground">
          <Link to="/legal/support" className="underline underline-offset-2">
            {t("legal.support")}
          </Link>
        </div>
      </div>

      {twoFaEmail && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !otpLoading && setTwoFaEmail(null)}
        >
          <div
            className="glass w-full max-w-sm space-y-4 rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">{t("login.twoFaTitle")}</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              {t("login.twoFaSent")} <strong>{twoFaEmail}</strong>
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
            <Button
              onClick={verify2fa}
              disabled={otpLoading || otpCode.length !== 6}
              className="w-full"
            >
              {otpLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : t("login.twoFaConfirm")}
            </Button>
            <button
              className="w-full text-center text-xs text-muted-foreground underline disabled:no-underline disabled:opacity-60"
              onClick={resend2fa}
              disabled={resendCooldown.isCoolingDown}
            >
              {resendCooldown.isCoolingDown
                ? t("login.twoFaResendIn", { s: resendCooldown.remaining })
                : t("login.twoFaResend")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
