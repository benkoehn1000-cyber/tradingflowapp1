import { useEffect, useState, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Conversation = {
  id: string;
  type: "dm" | "global" | "group";
  name: string | null;
  image_url: string | null;
  description: string | null;
  visibility: "public" | "private" | "invite_only";
  write_policy: "all_members" | "admins_only";
  owner_id: string | null;
  created_at: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  image_url: string | null;
  reply_to_id: string | null;
  deleted_at: string | null;
  created_at: string;
};

export type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
  is_online: boolean;
  last_seen: string | null;
  subscription_tier: "free" | "pro" | null;
};

export type Member = {
  conversation_id: string;
  user_id: string;
  role: "owner" | "admin" | "mod" | "member";
  joined_at: string;
  last_read_at: string;
  banned: boolean;
  muted_until: string | null;
  profile?: Profile | null;
};

export function useCurrentUser() {
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);
  return userId;
}

export function useMyConversations() {
  const userId = useCurrentUser();
  return useQuery({
    queryKey: ["community", "my-conversations", userId],
    enabled: !!userId,
    queryFn: async () => {
      // Fetch all conversations user is a member of + global
      const { data: memberships } = await supabase
        .from("conversation_members")
        .select("conversation_id, last_read_at, role")
        .eq("user_id", userId!);
      const convIds = (memberships ?? []).map((m) => m.conversation_id);
      if (convIds.length === 0)
        return [] as Array<
          Conversation & {
            lastMessage?: Message;
            unread: number;
            otherProfile?: Profile | null;
            role: string;
          }
        >;

      const { data: convs } = await supabase.from("conversations").select("*").in("id", convIds);

      const { data: lastMessages } = await supabase
        .from("messages")
        .select("*")
        .in("conversation_id", convIds)
        .order("created_at", { ascending: false })
        .limit(200);

      // For DMs, fetch the "other" user profile
      const dmConvs = (convs ?? []).filter((c) => c.type === "dm");
      const dmIds = dmConvs.map((c) => c.id);
      const otherProfileByConv: Record<string, Profile | null> = {};
      if (dmIds.length > 0) {
        const { data: dmMembers } = await supabase
          .from("conversation_members")
          .select("conversation_id, user_id")
          .in("conversation_id", dmIds);
        const otherIds = Array.from(
          new Set((dmMembers ?? []).filter((m) => m.user_id !== userId).map((m) => m.user_id)),
        );
        if (otherIds.length > 0) {
          const { data: profs } = await supabase.rpc("get_public_profiles", { _ids: otherIds });
          const profById: Record<string, Profile> = {};
          ((profs ?? []) as unknown as Profile[]).forEach((p) => {
            profById[p.id] = p;
          });
          (dmMembers ?? []).forEach((m) => {
            if (m.user_id !== userId)
              otherProfileByConv[m.conversation_id] = profById[m.user_id] ?? null;
          });
        }
      }

      const membershipMap: Record<string, { last_read_at: string; role: string }> = {};
      (memberships ?? []).forEach((m) => {
        membershipMap[m.conversation_id] = { last_read_at: m.last_read_at, role: m.role };
      });

      const out = (convs ?? []).map((c) => {
        const last = (lastMessages ?? []).find((m) => m.conversation_id === c.id);
        const lr = membershipMap[c.id]?.last_read_at;
        const unread = (lastMessages ?? []).filter(
          (m) =>
            m.conversation_id === c.id &&
            lr &&
            new Date(m.created_at) > new Date(lr) &&
            m.sender_id !== userId,
        ).length;
        return {
          ...(c as Conversation),
          lastMessage: last as Message | undefined,
          unread,
          otherProfile: otherProfileByConv[c.id] ?? null,
          role: membershipMap[c.id]?.role ?? "member",
        };
      });
      out.sort((a, b) => {
        const ta = a.lastMessage?.created_at ?? a.created_at;
        const tb = b.lastMessage?.created_at ?? b.created_at;
        return tb.localeCompare(ta);
      });
      return out;
    },
  });
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: ["community", "conversation", conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data } = await supabase
        .from("conversations")
        .select("*")
        .eq("id", conversationId!)
        .maybeSingle();
      return data as Conversation | null;
    },
  });
}

export function useMessages(conversationId: string | undefined) {
  const qc = useQueryClient();
  const userId = useCurrentUser();
  const query = useQuery({
    queryKey: ["community", "messages", conversationId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", conversationId!)
        .order("created_at", { ascending: true })
        .limit(500);
      return (data ?? []) as Message[];
    },
  });

  // Realtime subscription
  useEffect(() => {
    if (!conversationId) return;
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          qc.setQueryData<Message[]>(["community", "messages", conversationId], (old = []) => {
            if (old.some((m) => m.id === payload.new.id)) return old;
            return [...old, payload.new as Message];
          });
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          qc.setQueryData<Message[]>(["community", "messages", conversationId], (old = []) =>
            old.map((m) => (m.id === payload.new.id ? (payload.new as Message) : m)),
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          qc.setQueryData<Message[]>(["community", "messages", conversationId], (old = []) =>
            old.filter((m) => m.id !== (payload.old as { id: string }).id),
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, qc]);

  // Mark as read
  useEffect(() => {
    if (!conversationId || !userId) return;
    const t = setTimeout(() => {
      supabase
        .from("conversation_members")
        .update({ last_read_at: new Date().toISOString() })
        .eq("conversation_id", conversationId)
        .eq("user_id", userId)
        .then(() => {
          qc.invalidateQueries({ queryKey: ["community", "my-conversations"] });
        });
    }, 600);
    return () => clearTimeout(t);
  }, [conversationId, userId, query.data?.length, qc]);

  return query;
}

export function useMembers(conversationId: string | undefined) {
  return useQuery({
    queryKey: ["community", "members", conversationId],
    enabled: !!conversationId,
    queryFn: async (): Promise<Member[]> => {
      const { data: mems } = await supabase
        .from("conversation_members")
        .select("*")
        .eq("conversation_id", conversationId!);
      const ids = (mems ?? []).map((m) => m.user_id);
      if (ids.length === 0) return [];
      const { data: profs } = await supabase.rpc("get_public_profiles", { _ids: ids });
      const profMap: Record<string, Profile> = {};
      ((profs ?? []) as unknown as Profile[]).forEach((p) => {
        profMap[p.id] = p;
      });
      return (mems ?? []).map((m) => ({ ...(m as Member), profile: profMap[m.user_id] ?? null }));
    },
  });
}

export function useProfilesByIds(ids: string[]) {
  return useQuery({
    queryKey: ["community", "profiles", ids.sort().join(",")],
    enabled: ids.length > 0,
    queryFn: async () => {
      const { data } = await supabase.rpc("get_public_profiles", { _ids: ids });
      return (data ?? []) as unknown as Profile[];
    },
  });
}

export async function sendMessage(params: {
  conversationId: string;
  senderId: string;
  content?: string;
  imageUrl?: string;
  replyToId?: string;
}) {
  const { error } = await supabase.from("messages").insert({
    conversation_id: params.conversationId,
    sender_id: params.senderId,
    content: params.content ?? null,
    image_url: params.imageUrl ?? null,
    reply_to_id: params.replyToId ?? null,
  });
  if (error) throw error;
}

// chat-media is a private bucket — uploads use a scoped path and a long-lived signed URL.
// Path schemes enforced by RLS:
//   avatars/{userId}/...                   (any signed-in user can read)
//   chat/{conversationId}/{userId}/...     (only conv members can read)
//   groups/{conversationId}/{userId}/...   (only conv members can read)
const CHAT_MEDIA_SIGNED_URL_TTL = 60 * 60 * 24 * 365; // 1 year

export async function uploadChatMedia(opts: {
  file: File;
  userId: string;
  scope: "avatars" | "chat" | "groups";
  conversationId?: string;
}): Promise<string> {
  const ext = opts.file.name.split(".").pop() || "jpg";
  const fileName = `${crypto.randomUUID()}.${ext}`;
  const path =
    opts.scope === "avatars"
      ? `avatars/${opts.userId}/${fileName}`
      : `${opts.scope}/${opts.conversationId}/${opts.userId}/${fileName}`;
  if (opts.scope !== "avatars" && !opts.conversationId) {
    throw new Error("conversationId required");
  }
  const { error } = await supabase.storage
    .from("chat-media")
    .upload(path, opts.file, { contentType: opts.file.type, upsert: true });
  if (error) throw error;
  const { data, error: sErr } = await supabase.storage
    .from("chat-media")
    .createSignedUrl(path, CHAT_MEDIA_SIGNED_URL_TTL);
  if (sErr || !data) throw sErr ?? new Error("Failed to sign URL");
  return data.signedUrl;
}

/** @deprecated kept for backward compatibility — use uploadChatMedia with an explicit scope */
export async function uploadChatImage(
  file: File,
  userId: string,
  conversationId?: string,
): Promise<string> {
  return uploadChatMedia({
    file,
    userId,
    scope: conversationId ? "chat" : "avatars",
    conversationId,
  });
}

export async function findOrCreateDM(currentUserId: string, otherUserId: string): Promise<string> {
  // Find existing DM where both are members
  const { data: mine } = await supabase
    .from("conversation_members")
    .select("conversation_id, conversations!inner(type)")
    .eq("user_id", currentUserId);
  const myDmIds = (mine ?? [])
    .filter((m: any) => m.conversations?.type === "dm")
    .map((m: any) => m.conversation_id);
  if (myDmIds.length > 0) {
    const { data: theirs } = await supabase
      .from("conversation_members")
      .select("conversation_id")
      .eq("user_id", otherUserId)
      .in("conversation_id", myDmIds);
    if (theirs && theirs.length > 0) return theirs[0].conversation_id;
  }
  // Create new DM
  const { data: conv, error } = await supabase
    .from("conversations")
    .insert({ type: "dm", owner_id: currentUserId, visibility: "private" })
    .select()
    .single();
  if (error) throw error;
  // Add the other member (trigger added the owner)
  await supabase.from("conversation_members").insert({
    conversation_id: conv.id,
    user_id: otherUserId,
    role: "member",
  });
  return conv.id;
}

export async function searchUsers(q: string, currentUserId: string): Promise<Profile[]> {
  if (!q.trim()) return [];
  const { data } = await supabase.rpc("search_public_profiles", { _q: q, _exclude: currentUserId });
  return (data ?? []) as unknown as Profile[];
}

export async function searchPublicGroups(q: string) {
  let query = supabase
    .from("conversations")
    .select("*")
    .eq("type", "group")
    .in("visibility", ["public", "private"])
    .limit(30);
  if (q.trim()) query = query.ilike("name", `%${q}%`);
  const { data } = await query;
  return (data ?? []) as Conversation[];
}

export function usePresence() {
  const userId = useCurrentUser();
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("profiles")
      .update({ is_online: true, last_seen: new Date().toISOString() })
      .eq("id", userId)
      .then(() => {});
    const channel = supabase.channel(`presence:user:${userId}`);
    channel.subscribe();
    const onUnload = () => {
      supabase
        .from("profiles")
        .update({ is_online: false, last_seen: new Date().toISOString() })
        .eq("id", userId)
        .then(() => {});
    };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      onUnload();
      supabase.removeChannel(channel);
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [userId]);
}

export function useTyping(conversationId: string | undefined) {
  const userId = useCurrentUser();
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [channel, setChannel] = useState<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!conversationId || !userId) return;
    const ch = supabase.channel(`typing:${conversationId}`, {
      config: { broadcast: { self: false } },
    });
    ch.on("broadcast", { event: "typing" }, (payload) => {
      const u = (payload.payload as { userId: string }).userId;
      setTypingUsers((prev) => {
        if (prev.includes(u)) return prev;
        const next = [...prev, u];
        setTimeout(() => setTypingUsers((p) => p.filter((x) => x !== u)), 3000);
        return next;
      });
    });
    ch.subscribe();
    setChannel(ch);
    return () => {
      supabase.removeChannel(ch);
      setChannel(null);
    };
  }, [conversationId, userId]);

  const sendTyping = useCallback(() => {
    if (!channel || !userId) return;
    channel.send({ type: "broadcast", event: "typing", payload: { userId } });
  }, [channel, userId]);

  return { typingUsers, sendTyping };
}
