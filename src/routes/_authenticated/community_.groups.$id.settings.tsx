import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, UserPlus, Crown, Shield, ShieldCheck, UserMinus, Link2, Copy } from "lucide-react";
import { useConversation, useMembers, useCurrentUser, type Member } from "@/hooks/use-community";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/community_/groups/$id/settings")({
  component: GroupSettings,
});

function GroupSettings() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const userId = useCurrentUser();
  const { data: conv } = useConversation(id);
  const { data: members = [], refetch } = useMembers(id);
  const myRole = members.find((m) => m.user_id === userId)?.role;
  const isAdmin = myRole === "owner" || myRole === "admin";
  const [invite, setInvite] = useState<string | null>(null);

  const setRole = async (m: Member, role: Member["role"]) => {
    const { error } = await supabase.from("conversation_members").update({ role }).eq("conversation_id", id).eq("user_id", m.user_id);
    if (error) toast.error(error.message); else { toast.success("Role updated"); refetch(); }
  };

  const kick = async (m: Member) => {
    const { error } = await supabase.from("conversation_members").delete().eq("conversation_id", id).eq("user_id", m.user_id);
    if (error) toast.error(error.message); else { toast.success("Removed"); refetch(); }
  };

  const createInvite = async () => {
    if (!userId) return;
    const code = Math.random().toString(36).slice(2, 10).toUpperCase();
    const { error } = await supabase.from("group_invites").insert({ conversation_id: id, code, created_by: userId });
    if (error) toast.error(error.message); else setInvite(code);
  };

  const copyInvite = () => {
    if (!invite) return;
    const url = `${window.location.origin}/community/join/${invite}`;
    navigator.clipboard.writeText(url);
    toast.success("Invite link copied");
  };

  return (
    <div className="px-5 pt-14 pb-32 min-h-screen">
      <div className="mb-5 flex items-center gap-3">
        <button onClick={() => navigate({ to: "/community/$conversationId", params: { conversationId: id } })} className="flex h-9 w-9 items-center justify-center rounded-full glass">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">Group settings</h1>
      </div>

      <div className="glass mb-5 rounded-3xl p-5 text-center">
        {conv?.image_url ? (
          <img src={conv.image_url} alt="" className="mx-auto h-20 w-20 rounded-3xl object-cover" />
        ) : (
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary text-2xl font-bold">{conv?.name?.charAt(0) ?? "G"}</div>
        )}
        <h2 className="mt-3 text-lg font-bold">{conv?.name}</h2>
        {conv?.description && <p className="mt-1 text-xs text-muted-foreground">{conv.description}</p>}
        <p className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">{conv?.visibility}</p>
      </div>

      {isAdmin && (
        <div className="mb-5">
          <button onClick={createInvite} className="glass flex w-full items-center gap-3 rounded-2xl p-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15"><Link2 className="h-4 w-4 text-primary" /></div>
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold">Generate invite link</p>
              <p className="text-xs text-muted-foreground">Share with anyone to let them join</p>
            </div>
          </button>
          {invite && (
            <button onClick={copyInvite} className="mt-2 flex w-full items-center gap-2 rounded-2xl border border-primary/40 bg-primary/5 p-3">
              <Copy className="h-4 w-4 text-primary" />
              <span className="flex-1 text-left text-xs font-mono">{invite}</span>
              <span className="text-[10px] text-muted-foreground">Tap to copy link</span>
            </button>
          )}
        </div>
      )}

      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">{members.length} members</p>
      </div>
      <ul className="space-y-2">
        {members.map((m) => (
          <li key={m.user_id} className="glass flex items-center gap-3 rounded-2xl p-3">
            {m.profile?.avatar_url ? (
              <img src={m.profile.avatar_url} alt="" className="h-10 w-10 rounded-full object-cover" />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold">{(m.profile?.display_name ?? "?").charAt(0).toUpperCase()}</div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{m.profile?.display_name ?? m.profile?.username ?? "Trader"}</p>
              <p className="flex items-center gap-1 text-[10px] capitalize text-muted-foreground">
                {m.role === "owner" && <Crown className="h-3 w-3 text-amber-400" />}
                {m.role === "admin" && <ShieldCheck className="h-3 w-3 text-primary" />}
                {m.role === "mod" && <Shield className="h-3 w-3 text-primary/70" />}
                {m.role}
              </p>
            </div>
            {isAdmin && m.user_id !== userId && m.role !== "owner" && (
              <div className="flex gap-1">
                <select
                  value={m.role}
                  onChange={(e) => setRole(m, e.target.value as Member["role"])}
                  className="rounded-lg border border-border bg-card px-2 py-1 text-[10px]"
                >
                  <option value="member">Member</option>
                  <option value="mod">Mod</option>
                  <option value="admin">Admin</option>
                </select>
                <button onClick={() => kick(m)} className="flex h-7 w-7 items-center justify-center rounded-lg bg-destructive/15 text-destructive">
                  <UserMinus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
