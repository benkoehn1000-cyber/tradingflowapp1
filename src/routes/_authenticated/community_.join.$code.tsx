import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-community";
import { useSubscription, openPaywall } from "@/hooks/use-subscription";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/community_/join/$code")({
  component: JoinByCode,
  head: () => ({ meta: [
    { title: "Join a group | TradingFlow" },
    { name: "description", content: "Accept a private TradingFlow community invitation." },
    { property: "og:title", content: "Join a group | TradingFlow" },
    { property: "og:description", content: "Accept a private TradingFlow community invitation." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});

function JoinByCode() {
  const { code } = Route.useParams();
  const navigate = useNavigate();
  const userId = useCurrentUser();
  const { isPro, loading: subLoading } = useSubscription();
  const [status, setStatus] = useState("Joining group…");

  useEffect(() => {
    if (!userId || subLoading) return;
    if (!isPro) {
      openPaywall("generic");
      setStatus("Pro subscription required to join groups");
      const t = setTimeout(() => navigate({ to: "/community" }), 800);
      return () => clearTimeout(t);
    }
    (async () => {
      const { data: conversationId, error } = await supabase.rpc("redeem_group_invite", { _code: code });
      if (error || !conversationId) {
        toast.error(error?.message ?? "Could not join");
        setStatus(error?.message ?? "Could not join");
        return;
      }
      navigate({
        to: "/community/$conversationId",
        params: { conversationId },
      });
    })();
  }, [code, userId, navigate, isPro, subLoading]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">{status}</p>
    </div>
  );
}
