import { createFileRoute, Outlet, redirect, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BottomNav } from "@/components/BottomNav";
import { UpgradeBanner } from "@/components/UpgradeBanner";
import { PaywallModal } from "@/components/PaywallModal";
import { ProTeaserModal, openProTeaser } from "@/components/ProTeaserModal";
import { useSubscription } from "@/hooks/use-subscription";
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
          .select("onboarding_completed")
          .eq("id", sess.session.user.id)
          .maybeSingle();
        const done = profile?.onboarding_completed ?? false;
        setNeedsOnboarding(!done);
        if (!done && !isOnboarding) {
          navigate({ to: "/onboarding" });
        }
      }
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { isPro, loading: subLoading } = useSubscription();
  useEffect(() => {
    if (!ready || subLoading || isPro || isOnboarding || needsOnboarding) return;
    const KEY = "zt_paywall_shown";
    if (sessionStorage.getItem(KEY)) return;
    sessionStorage.setItem(KEY, "1");
    const t = setTimeout(() => openProTeaser(), 800);
    return () => clearTimeout(t);
  }, [ready, subLoading, isPro, isOnboarding, needsOnboarding]);

  // Persist last visited route so refresh / re-open returns to the same page
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isOnboarding) return;
    if (!location.pathname || location.pathname === "/") return;
    localStorage.setItem("tj_last_route", `${window.location.pathname}${window.location.search}`);
  }, [location.pathname, isOnboarding]);

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  return (
    <div className={`min-h-screen-safe ${isOnboarding || isConversation ? "" : "pb-28 md:pb-8 md:pl-64"}`}>
      {!isOnboarding && !needsOnboarding && !isConversation && <UpgradeBanner />}
      <Outlet />
      {!isOnboarding && !needsOnboarding && !isConversation && <BottomNav />}
      <PaywallModal />
      <ProTeaserModal />
    </div>
  );
}
