import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  UserPlus,
  Crown,
  Shield,
  ShieldCheck,
  UserMinus,
  Link2,
  Copy,
  Camera,
  Pencil,
  MessageSquare,
  Lock,
  Users,
  ArrowRightLeft,
  Trash2,
  AlertTriangle,
  Loader2,
  Check,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useConversation,
  useMembers,
  useCurrentUser,
  uploadChatImage,
  type Member,
} from "@/hooks/use-community";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SwipeConfirm } from "@/components/SwipeConfirm";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/community_/groups/$id/settings")({
  component: GroupSettings,
  head: () => ({ meta: [
    { title: "Group settings | TradingFlow" },
    { name: "description", content: "Manage your TradingFlow group, members and secure invitations." },
    { property: "og:title", content: "Group settings | TradingFlow" },
    { property: "og:description", content: "Manage your TradingFlow group, members and secure invitations." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});

function GroupSettings() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const userId = useCurrentUser();
  const { data: conv } = useConversation(id);
  const { data: members = [], refetch } = useMembers(id);
  const myRole = members.find((m) => m.user_id === userId)?.role;
  const isOwner = conv?.owner_id === userId;
  const isAdmin = myRole === "owner" || myRole === "admin";

  const [invite, setInvite] = useState<string | null>(null);

  // Editable fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Transfer ownership
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferTarget, setTransferTarget] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);

  // Delete group
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (conv) {
      setName(conv.name ?? "");
      setDescription(conv.description ?? "");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conv?.id]);

  const isGroup = conv?.type === "group";
  const writePolicy = conv?.write_policy ?? "all_members";
  const visibility = conv?.visibility ?? "public";

  const setRole = async (m: Member, role: Member["role"]) => {
    const { error } = await supabase
      .from("conversation_members")
      .update({ role })
      .eq("conversation_id", id)
      .eq("user_id", m.user_id);
    if (error) toast.error(error.message);
    else {
      toast.success("Role updated");
      refetch();
    }
  };

  const kick = async (m: Member) => {
    const { error } = await supabase
      .from("conversation_members")
      .delete()
      .eq("conversation_id", id)
      .eq("user_id", m.user_id);
    if (error) toast.error(error.message);
    else {
      toast.success("Removed");
      refetch();
    }
  };

  const saveMeta = async () => {
    if (!conv) return;
    if (name.trim().length < 2) return toast.error("Name must be at least 2 characters");
    setSavingMeta(true);
    const { error } = await supabase
      .from("conversations")
      .update({ name: name.trim(), description: description.trim() || null })
      .eq("id", id);
    setSavingMeta(false);
    if (error) return toast.error(error.message);
    toast.success("Group updated");
    qc.invalidateQueries({ queryKey: ["community", "conversation", id] });
    qc.invalidateQueries({ queryKey: ["community", "my-conversations"] });
  };

  const onPickImage = () => fileRef.current?.click();

  const onImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !userId) return;
    setUploadingImage(true);
    try {
      const { uploadChatMedia } = await import("@/hooks/use-community");
      const url = await uploadChatMedia({ file, userId, scope: "groups", conversationId: id });
      const { error } = await supabase
        .from("conversations")
        .update({ image_url: url })
        .eq("id", id);
      if (error) throw error;
      toast.success("Picture updated");
      qc.invalidateQueries({ queryKey: ["community", "conversation", id] });
      qc.invalidateQueries({ queryKey: ["community", "my-conversations"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingImage(false);
    }
  };

  const setWritePolicy = async (next: "all_members" | "admins_only") => {
    const { error } = await supabase
      .from("conversations")
      .update({ write_policy: next })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(next === "admins_only" ? "Read-only for members" : "Everyone can write");
    qc.invalidateQueries({ queryKey: ["community", "conversation", id] });
  };

  const setVisibility = async (next: "public" | "private" | "invite_only") => {
    const { error } = await supabase
      .from("conversations")
      .update({ visibility: next })
      .eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Visibility updated");
    qc.invalidateQueries({ queryKey: ["community", "conversation", id] });
  };

  const createInvite = async () => {
    if (!userId) return;
    const code = crypto.randomUUID().replaceAll("-", "").toUpperCase();
    const { error } = await supabase
      .from("group_invites")
      .insert({ conversation_id: id, code, created_by: userId });
    if (error) toast.error(error.message);
    else setInvite(code);
  };

  const copyInvite = () => {
    if (!invite) return;
    const url = `${window.location.origin}/community/join/${invite}`;
    navigator.clipboard.writeText(url);
    toast.success("Invite link copied");
  };

  const transferOwnership = async () => {
    if (!transferTarget) return;
    setTransferring(true);
    const { error } = await supabase.rpc("transfer_group_ownership", {
      _conv: id,
      _new_owner: transferTarget,
    });
    setTransferring(false);
    if (error) {
      toast.error(error.message);
      throw error;
    }
    toast.success("Ownership transferred");
    setTransferOpen(false);
    setTransferTarget(null);
    qc.invalidateQueries({ queryKey: ["community", "conversation", id] });
    refetch();
  };

  const deleteGroup = async () => {
    setDeleting(true);
    const { error } = await supabase.from("conversations").delete().eq("id", id);
    setDeleting(false);
    if (error) {
      toast.error(error.message);
      throw error;
    }
    toast.success("Group deleted");
    qc.invalidateQueries({ queryKey: ["community", "my-conversations"] });
    navigate({ to: "/community" });
  };

  const otherMembers = members.filter((m) => m.user_id !== userId && !m.banned);

  return (
    <div className="px-5 pb-32 pt-14 min-h-screen">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onImageSelected}
      />

      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() =>
            navigate({ to: "/community/$conversationId", params: { conversationId: id } })
          }
          className="glass flex h-9 w-9 items-center justify-center rounded-full"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">Group settings</h1>
      </div>

      {/* Header card */}
      <div className="glass mb-5 rounded-3xl p-5 text-center">
        <div className="relative mx-auto h-20 w-20">
          {conv?.image_url ? (
            <img src={conv.image_url} alt="" className="h-20 w-20 rounded-3xl object-cover" />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-secondary text-2xl font-bold">
              {conv?.name?.charAt(0) ?? "G"}
            </div>
          )}
          {isAdmin && isGroup && (
            <button
              onClick={onPickImage}
              disabled={uploadingImage}
              className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg"
            >
              {uploadingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Camera className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
        <h2 className="mt-3 text-lg font-bold">{conv?.name}</h2>
        {conv?.description && (
          <p className="mt-1 text-xs text-muted-foreground">{conv.description}</p>
        )}
        <p className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground">
          {visibility}
        </p>
      </div>

      {/* Edit name + description (admins) */}
      {isAdmin && isGroup && (
        <section className="glass mb-5 space-y-3 rounded-3xl p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Pencil className="h-4 w-4" /> Group info
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-name">Name</Label>
            <Input
              id="g-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="g-desc">Description / rules</Label>
            <Textarea
              id="g-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="What is this group about? House rules…"
            />
          </div>
          <Button onClick={saveMeta} disabled={savingMeta} className="w-full">
            {savingMeta ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save changes"}
          </Button>
        </section>
      )}

      {/* Permissions (admins) */}
      {isAdmin && isGroup && (
        <section className="glass mb-5 space-y-4 rounded-3xl p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Lock className="h-4 w-4" /> Permissions
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold">Who can send messages</p>
            <div className="grid grid-cols-2 gap-2">
              <PermBtn
                active={writePolicy === "all_members"}
                onClick={() => setWritePolicy("all_members")}
                icon={<MessageSquare className="h-4 w-4" />}
                label="Everyone"
                hint="All members can write"
              />
              <PermBtn
                active={writePolicy === "admins_only"}
                onClick={() => setWritePolicy("admins_only")}
                icon={<Lock className="h-4 w-4" />}
                label="Admins only"
                hint="Members can only read"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold">Visibility</p>
            <div className="grid grid-cols-3 gap-2">
              <PermBtn
                active={visibility === "public"}
                onClick={() => setVisibility("public")}
                icon={<Users className="h-4 w-4" />}
                label="Public"
                hint="Anyone can find"
              />
              <PermBtn
                active={visibility === "private"}
                onClick={() => setVisibility("private")}
                icon={<Shield className="h-4 w-4" />}
                label="Private"
                hint="Listed, join by request"
              />
              <PermBtn
                active={visibility === "invite_only"}
                onClick={() => setVisibility("invite_only")}
                icon={<Link2 className="h-4 w-4" />}
                label="Invite only"
                hint="Link required"
              />
            </div>
          </div>
        </section>
      )}

      {/* Invite link */}
      {isAdmin && (
        <div className="mb-5">
          <button
            onClick={createInvite}
            className="glass flex w-full items-center gap-3 rounded-2xl p-4"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/15">
              <Link2 className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-sm font-semibold">Generate invite link</p>
              <p className="text-xs text-muted-foreground">Share with anyone to let them join</p>
            </div>
          </button>
          {invite && (
            <button
              onClick={copyInvite}
              className="mt-2 flex w-full items-center gap-2 rounded-2xl border border-primary/40 bg-primary/5 p-3"
            >
              <Copy className="h-4 w-4 text-primary" />
              <span className="flex-1 text-left text-xs font-mono">{invite}</span>
              <span className="text-[10px] text-muted-foreground">Tap to copy link</span>
            </button>
          )}
        </div>
      )}

      {/* Members */}
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {members.length} members
        </p>
      </div>
      <ul className="space-y-2">
        {members.map((m) => (
          <li key={m.user_id} className="glass flex items-center gap-3 rounded-2xl p-3">
            {m.profile?.avatar_url ? (
              <img
                src={m.profile.avatar_url}
                alt=""
                className="h-10 w-10 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
                {(m.profile?.display_name ?? "?").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {m.profile?.display_name ?? m.profile?.username ?? "Trader"}
              </p>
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
                <button
                  onClick={() => kick(m)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-destructive/15 text-destructive"
                >
                  <UserMinus className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {/* Owner-only danger zone */}
      {isOwner && isGroup && (
        <section className="mt-8 space-y-3">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setTransferOpen(true)}
            disabled={otherMembers.length === 0}
          >
            <ArrowRightLeft className="mr-2 h-4 w-4" /> Transfer ownership
          </Button>
          <Button variant="destructive" className="w-full" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="mr-2 h-4 w-4" /> Delete group
          </Button>
          <p className="text-center text-[10px] text-muted-foreground">
            Groups stay forever. Only you, the owner, can delete or transfer this group.
          </p>
        </section>
      )}

      {/* Transfer ownership modal */}
      {transferOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => !transferring && setTransferOpen(false)}
        >
          <div
            className="glass-strong w-full max-w-md space-y-4 rounded-3xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2">
              <ArrowRightLeft className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-bold">Transfer ownership</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Pick a member to become the new owner. You will become an admin.
            </p>
            <div className="max-h-64 space-y-2 overflow-y-auto">
              {otherMembers.map((m) => (
                <button
                  key={m.user_id}
                  onClick={() => setTransferTarget(m.user_id)}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${
                    transferTarget === m.user_id
                      ? "border-primary bg-primary/10"
                      : "border-border bg-card"
                  }`}
                >
                  {m.profile?.avatar_url ? (
                    <img
                      src={m.profile.avatar_url}
                      alt=""
                      className="h-9 w-9 rounded-full object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
                      {(m.profile?.display_name ?? "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="flex-1 truncate text-sm font-semibold">
                    {m.profile?.display_name ?? m.profile?.username ?? "Trader"}
                  </span>
                  {transferTarget === m.user_id && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
            <SwipeConfirm
              label="→ Swipe to transfer ownership"
              confirmedLabel="Transferring…"
              loading={transferring}
              disabled={!transferTarget}
              onConfirm={async () => {
                await transferOwnership().catch(() => {});
              }}
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setTransferOpen(false)}
              disabled={transferring}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Delete group modal */}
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
              <h2 className="text-lg font-bold">Delete this group?</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              This will permanently delete the group, all messages and memberships. This cannot be
              undone. If you only want to leave, transfer ownership first.
            </p>
            <SwipeConfirm
              label="→ Swipe to delete group"
              confirmedLabel="Deleting…"
              loading={deleting}
              onConfirm={async () => {
                await deleteGroup().catch(() => {});
              }}
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PermBtn({
  active,
  onClick,
  icon,
  label,
  hint,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
        active ? "border-primary bg-primary/10" : "border-border bg-card hover:bg-secondary"
      }`}
    >
      <div className="flex items-center gap-2">
        <span className={active ? "text-primary" : "text-muted-foreground"}>{icon}</span>
        <span className="text-xs font-semibold">{label}</span>
      </div>
      <span className="text-[10px] text-muted-foreground">{hint}</span>
    </button>
  );
}
