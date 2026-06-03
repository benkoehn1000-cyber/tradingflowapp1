import { createFileRoute, Outlet, redirect, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/BottomNav";
import { PullToRefresh } from "@/components/PullToRefresh";
import { PaywallModal } from "@/components/PaywallModal";
import { ProTeaserModal } from "@/components/ProTeaserModal";
import { HardPaywall } from "@/components/HardPaywall";
import { ProfileButton } from "@/components/ProfileButton";
import { useSubscription } from "@/hooks/use-subscription";
import { setAppLanguage } from "@/i18n";
import { langForCountry } from "@/i18n/countries";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw redirect({ to: "/login" });
  },
  component: AuthLayout,
});

function AuthLayout() {
  const [ready, setReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isOnboarding = location.pathname.startsWith("/onboarding");
  const isConversation = /^\/community\/[^/]+/.test(location.pathname);

  useEffect(() => {
    (async () => {
      const { data: sess } = await supabase.auth.getSession();
      if (sess.session) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed, country")
          .eq("id", sess.session.user.id)
          .maybeSingle();
        const done = profile?.onboarding_completed ?? false;
        // Sync language from country if no manual override saved yet
        try {
          const override = typeof window !== "undefined" ? window.localStorage.getItem("app.language") : null;
          if (!override && profile?.country) {
            setAppLanguage(langForCountry(profile.country));
          }
        } catch {}
        setNeedsOnboarding(!done);
        if (!done && !isOnboarding) {
          navigate({ to: "/onboarding" });
        }
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { isPro, loading: subLoading, refresh } = useSubscription();

  // Persist last visited route so refresh / re-open returns to the same page
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isOnboarding) return;
    if (!location.pathname || location.pathname === "/") return;
    localStorage.setItem("tj_last_route", `${window.location.pathname}${window.location.search}`);
  }, [location.pathname, isOnboarding]);

  if (!ready || subLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  // Hard paywall: must subscribe to use the app. Onboarding still runs first
  // (it ends with its own paywall step that flips the user to Pro).
  if (!isOnboarding && !needsOnboarding && !isPro) {
    return <HardPaywall onSubscribed={() => refresh()} />;
  }

  const queryClient = useQueryClient();
  const router = useRouter();
  const handleRefresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries(),
      router.invalidate(),
    ]);
  };

  const showChrome = !isOnboarding && !needsOnboarding && !isConversation;
  const content = (
    <>
      <Outlet />
      {showChrome && <BottomNav />}
      {showChrome && <ProfileButton />}
      <PaywallModal />
      <ProTeaserModal />
    </>
  );

  return (
    <div className={`min-h-screen-safe ${isOnboarding || isConversation ? "" : "pb-28 md:pb-8 md:pl-64"}`}>
      {showChrome ? <PullToRefresh onRefresh={handleRefresh}>{content}</PullToRefresh> : content}
    </div>
  );
}
