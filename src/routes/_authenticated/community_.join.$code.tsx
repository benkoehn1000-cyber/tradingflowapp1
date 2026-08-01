import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCurrentUser } from "@/hooks/use-community";
import { useSubscription, openPaywall } from "@/hooks/use-subscription";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/community_/join/$code")({
  component: JoinByCode,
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
      const { data: inv } = await supabase
        .from("group_invites")
        .select("*")
        .eq("code", code)
        .maybeSingle();
      if (!inv) {
        setStatus("Invalid invite code");
        return;
      }
      if (inv.expires_at && new Date(inv.expires_at) < new Date()) {
        setStatus("This invite has expired");
        return;
      }
      if (inv.max_uses && inv.uses >= inv.max_uses) {
        setStatus("This invite is no longer valid");
        return;
      }
      const { error } = await supabase
        .from("conversation_members")
        .insert({ conversation_id: inv.conversation_id, user_id: userId, role: "member" });
      if (error && !error.message.includes("duplicate")) {
        toast.error(error.message);
        setStatus("Could not join");
        return;
      }
      await supabase
        .from("group_invites")
        .update({ uses: inv.uses + 1 })
        .eq("id", inv.id);
      navigate({
        to: "/community/$conversationId",
        params: { conversationId: inv.conversation_id },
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
