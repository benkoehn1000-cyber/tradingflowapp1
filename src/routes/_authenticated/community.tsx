import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Search,
  Plus,
  Users,
  MessageCircle,
  Globe2,
  ChevronRight,
  Hash,
  Crown,
} from "lucide-react";
import {
  useMyConversations,
  useCurrentUser,
  usePresence,
  type Conversation,
  type Message,
  type Profile,
} from "@/hooks/use-community";
import { useSubscription, openPaywall } from "@/hooks/use-subscription";
import { formatDistanceToNow } from "date-fns";

export const Route = createFileRoute("/_authenticated/community")({
  component: CommunityHome,
});

type Tab = "global" | "private" | "groups";

function CommunityHome() {
  const { t } = useTranslation();
  usePresence();
  const userId = useCurrentUser();
  const { data: convs = [], isLoading } = useMyConversations();
  const [tab, setTab] = useState<Tab>("global");
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const { isPro } = useSubscription();
  const goCreateGroup = () => {
    if (!isPro) {
      openPaywall("generic");
      return;
    }
    navigate({ to: "/community/create-group" });
  };

  const global = convs.find((c) => c.type === "global");
  const dms = convs.filter((c) => c.type === "dm");
  const groups = convs.filter((c) => c.type === "group");

  const filtered = useMemo(() => {
    const list = tab === "global" ? (global ? [global] : []) : tab === "private" ? dms : groups;
    if (!q.trim()) return list;
    const s = q.toLowerCase();
    return list.filter((c) => {
      const label =
        c.type === "dm"
          ? (c.otherProfile?.display_name ?? c.otherProfile?.username ?? "")
          : (c.name ?? "");
      return (
        label.toLowerCase().includes(s) || (c.lastMessage?.content ?? "").toLowerCase().includes(s)
      );
    });
  }, [tab, q, global, dms, groups]);

  const totalUnread = convs.reduce((sum, c) => sum + (c.unread || 0), 0);

  return (
    <div className="px-5 pt-14 pb-32 min-h-screen">
      {/* Header */}
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            {t("community.title")}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{t("nav.chat")}</h1>
          {totalUnread > 0 && <p className="mt-1 text-xs text-primary">{totalUnread}</p>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate({ to: "/community/new" })}
            className="glass flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95"
            aria-label="New chat"
          >
            <MessageCircle className="h-4 w-4" />
          </button>
          <button
            onClick={goCreateGroup}
            className="mr-12 flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform active:scale-95 md:mr-0"
            aria-label="Create group"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="glass relative mb-4 flex items-center rounded-2xl px-4">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("common.search")}
          className="ml-3 h-11 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>

      {/* Tabs */}
      <div className="glass mb-5 flex rounded-2xl p-1">
        {(
          [
            { key: "global", label: t("community.global"), icon: Globe2 },
            { key: "private", label: t("community.directMessages"), icon: MessageCircle },
            { key: "groups", label: t("community.groups"), icon: Users },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-all ${
                active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      {/* List */}
      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass h-16 animate-pulse rounded-2xl" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          tab={tab}
          onCreate={goCreateGroup}
          onNewDM={() => navigate({ to: "/community/new" })}
        />
      ) : (
        <ul className="space-y-2 animate-fade-in">
          {filtered.map((c) => (
            <ChatRow key={c.id} conv={c} currentUserId={userId} />
          ))}
        </ul>
      )}
    </div>
  );
}

function ChatRow({
  conv,
  currentUserId,
}: {
  conv: Conversation & { lastMessage?: Message; unread: number; otherProfile?: Profile | null };
  currentUserId: string | null;
}) {
  const isDM = conv.type === "dm";
  const isGlobal = conv.type === "global";
  const title = isDM
    ? (conv.otherProfile?.display_name ?? conv.otherProfile?.username ?? "Direct Message")
    : (conv.name ?? "Group");
  const avatar = isDM ? conv.otherProfile?.avatar_url : conv.image_url;
  const initial = (title || "?").charAt(0).toUpperCase();
  const lastTxt = conv.lastMessage?.deleted_at
    ? "Message deleted"
    : conv.lastMessage?.content
      ? (conv.lastMessage.sender_id === currentUserId ? "You: " : "") + conv.lastMessage.content
      : conv.lastMessage?.image_url
        ? "📷 Photo"
        : isGlobal
          ? "Open community chat"
          : "No messages yet";
  const time = conv.lastMessage?.created_at
    ? formatDistanceToNow(new Date(conv.lastMessage.created_at), { addSuffix: false })
    : "";

  return (
    <li>
      <Link
        to="/community/$conversationId"
        params={{ conversationId: conv.id }}
        className="glass flex items-center gap-3 rounded-2xl p-3 transition-all active:scale-[0.98] hover:bg-card/60"
      >
        <div className="relative shrink-0">
          {avatar ? (
            <img src={avatar} alt="" className="h-12 w-12 rounded-full object-cover" />
          ) : isGlobal ? (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-primary/10">
              <Globe2 className="h-5 w-5 text-primary" />
            </div>
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-base font-semibold">
              {conv.type === "group" ? <Hash className="h-5 w-5 text-muted-foreground" /> : initial}
            </div>
          )}
          {isDM && conv.otherProfile?.is_online && (
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-background bg-emerald-500" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1 truncate text-sm font-semibold">
              <span className="truncate">{title}</span>
              {isDM && conv.otherProfile?.subscription_tier === "pro" && (
                <Crown className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400 drop-shadow-[0_0_4px_oklch(0.85_0.18_85/0.6)]" />
              )}
            </p>
            {time && <span className="shrink-0 text-[10px] text-muted-foreground">{time}</span>}
          </div>
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted-foreground">{lastTxt}</p>
            {conv.unread > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">
                {conv.unread > 99 ? "99+" : conv.unread}
              </span>
            )}
          </div>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function EmptyState({
  tab,
  onCreate,
  onNewDM,
}: {
  tab: Tab;
  onCreate: () => void;
  onNewDM: () => void;
}) {
  return (
    <div className="glass mt-10 flex flex-col items-center gap-3 rounded-3xl px-6 py-10 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15">
        {tab === "private" ? (
          <MessageCircle className="h-6 w-6 text-primary" />
        ) : tab === "groups" ? (
          <Users className="h-6 w-6 text-primary" />
        ) : (
          <Globe2 className="h-6 w-6 text-primary" />
        )}
      </div>
      <h3 className="text-base font-semibold">
        {tab === "private"
          ? "No direct messages yet"
          : tab === "groups"
            ? "No groups yet"
            : "Join the Global Chat"}
      </h3>
      <p className="max-w-xs text-xs text-muted-foreground">
        {tab === "private"
          ? "Find another trader and start a private conversation."
          : tab === "groups"
            ? "Create a group for your strategy, prop firm, or community."
            : "The whole Trading Journey community is here."}
      </p>
      <button
        onClick={tab === "private" ? onNewDM : tab === "groups" ? onCreate : onNewDM}
        className="mt-1 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground transition-transform active:scale-95"
      >
        {tab === "private" ? "Find people" : tab === "groups" ? "Create group" : "Find people"}
      </button>
    </div>
  );
}
