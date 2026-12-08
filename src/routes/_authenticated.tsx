import { createFileRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/BottomNav";
import { PaywallModal } from "@/components/PaywallModal";
import { ProTeaserModal } from "@/components/ProTeaserModal";
import { HardPaywall } from "@/components/HardPaywall";
import { ServiceUnavailable } from "@/components/ServiceUnavailable";
import { ProfileButton } from "@/components/ProfileButton";

import { useSubscription } from "@/hooks/use-subscription";
import { setAppLanguage } from "@/i18n";
import { langForCountry } from "@/i18n/countries";
import { PAYWALL_ENABLED, subscriptionView } from "@/lib/subscription-access";
import { LOGIN_REQUIRED } from "@/lib/login-gate";


const AUTH_REDIRECT_KEY = "tj_auth_redirect";

function rememberAuthRedirect(pathname: string, search: string) {
  if (typeof window === "undefined") return;
  const target = `${pathname}${search}`;
  if (!target.startsWith("/") || target.startsWith("//") || target.startsWith("/login")) return;
  try {
    sessionStorage.setItem(AUTH_REDIRECT_KEY, target);
    localStorage.setItem(AUTH_REDIRECT_KEY, target);
  } catch {}
}

async function waitForPersistedSession() {
  // getSession already waits for the auth client's async storage hydration.
  // Repeated polling could still finish before the OAuth SIGNED_IN event was
  // delivered, so give that event one bounded chance before redirecting.
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;

  const params = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  if (!params.has("code") && !params.has("access_token") && !hash.has("access_token")) return null;

  return new Promise<Session | null>((resolve) => {
    let settled = false;
    let subscription: { unsubscribe: () => void } | undefined;
    const finish = (session: Session | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      subscription?.unsubscribe();
      resolve(session);
    };
    const timer = window.setTimeout(() => finish(null), 8000);
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) finish(session);
    });
    subscription = listener.subscription;
  });
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  component: AuthLayout,
});

function AuthLayout() {
  const [ready, setReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [guest, setGuest] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isOnboarding = location.pathname.startsWith("/onboarding");
  const isConversation = /^\/community\/[^/]+/.test(location.pathname);
  const isTradeDetail = /^\/journal\/[^/]+/.test(location.pathname);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const session = await waitForPersistedSession();
      if (cancelled) return;
      if (!session) {
        if (!LOGIN_REQUIRED) {
          setGuest(true);
          setReady(true);
          return;
        }
        const target = `${location.pathname}${location.searchStr ?? ""}`;
        rememberAuthRedirect(location.pathname, location.searchStr ?? "");
        navigate({ to: "/login", search: { redirect: target }, replace: true });
        return;
      }
      // The session is hydrated: show the app now. Profile/onboarding and
      // subscription requests must not leave the entire screen blank.
      setReady(true);
      const { data: profile } = await supabase
        .from("profiles")
        .select("onboarding_completed, country")
        .eq("id", session.user.id)
        .maybeSingle();
      if (cancelled) return;
      const done = profile?.onboarding_completed ?? false;
      // Sync language from country if no manual override saved yet
      try {
        const override =
          typeof window !== "undefined" ? window.localStorage.getItem("app.language") : null;
        if (!override && profile?.country) {
          setAppLanguage(langForCountry(profile.country));
        }
      } catch {}
      setNeedsOnboarding(!done);
      if (!done && !isOnboarding) {
        navigate({ to: "/onboarding" });
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
    // Re-check when navigating away from onboarding so BottomNav appears
    // immediately after the user finishes setup (no refresh required).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnboarding]);

  const { isPro, loading: checkingSubscription, unavailable, refresh } = useSubscription();

  // Persist last visited route so refresh / re-open returns to the same page
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isOnboarding) return;
    if (!location.pathname || location.pathname === "/") return;
    localStorage.setItem("tj_last_route", `${window.location.pathname}${window.location.search}`);
  }, [location.pathname, isOnboarding]);

  if (!ready) {
    return null;
  }


  // Guests (sign-in switched off) have no account to check, so show the app.
  const accessView = guest
    ? "content"
    : subscriptionView(isOnboarding, isPro, checkingSubscription, unavailable);
  // While the provider check is still running nothing is painted: no waiting
  // screen, no purchase screen. The cached decision usually settles this on the
  // first render, so this branch is only reached on a genuinely unknown account.
  if (accessView === "checking") return null;
  // The check could not be answered: say so plainly instead of painting nothing.
  if (accessView === "unavailable") return <ServiceUnavailable onRetry={refresh} />;
  if (accessView === "paywall") {
    return <HardPaywall onSubscribed={() => refresh()} />;
  }

  return (
    <div
      className={`min-h-screen-safe ${isOnboarding || isConversation ? "" : "pb-28 md:pb-8 md:pl-64"}`}
    >
      <Outlet />
      {!isOnboarding && !needsOnboarding && !isConversation && <BottomNav />}
      {!isOnboarding && !needsOnboarding && !isConversation && !isTradeDetail && <ProfileButton />}

      {PAYWALL_ENABLED && <PaywallModal />}
      {PAYWALL_ENABLED && <ProTeaserModal />}
    </div>
  );
}
