import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Send,
  Image as ImageIcon,
  Settings,
  X,
  Reply,
  Trash2,
  Copy,
  Smile,
  Hash,
  Globe2,
  Clock,
  Ban,
  ShieldOff,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Crown,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useConversation,
  useMessages,
  useMembers,
  useCurrentUser,
  useTyping,
  sendMessage,
  uploadChatImage,
  type Message,
} from "@/hooks/use-community";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { toast } from "sonner";
import { SharedTradeCard } from "@/components/SharedTradeCard";
import { useTranslation } from "react-i18next";
import { CURRENCY_SYMBOL } from "@/lib/currency";
import { useAccountCurrency } from "@/hooks/use-account-currency";

export const Route = createFileRoute("/_authenticated/community_/$conversationId")({
  component: ConversationView,
});

const EMOJIS = ["👍", "❤️", "🔥", "😂", "🙏", "🚀", "💯", "😢", "😮", "🎯", "📈", "📉"];

function ConversationView() {
  const { t } = useTranslation();
  const { currency: chatCurrency } = useAccountCurrency();
  const { conversationId } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const userId = useCurrentUser();
  const { data: conv } = useConversation(conversationId);
  const { data: messages = [] } = useMessages(conversationId);
  const { data: members = [] } = useMembers(conversationId);
  const { typingUsers, sendTyping } = useTyping(conversationId);

  const [input, setInput] = useState("");
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const COOLDOWN_SECONDS = 5;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setInterval(() => setCooldown((c) => (c <= 1 ? 0 : c - 1)), 1000);
    return () => clearInterval(t);
  }, [cooldown]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [zoomImg, setZoomImg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<Message | null>(null);
  const [tradePicker, setTradePicker] = useState(false);
  const [trades, setTrades] = useState<any[]>([]);
  const [loadingTrades, setLoadingTrades] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, typingUsers.length]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [conversationId]);

  const isDM = conv?.type === "dm";
  const isGlobal = conv?.type === "global";
  const otherMember = isDM ? members.find((m) => m.user_id !== userId) : null;
  const title = isDM
    ? (otherMember?.profile?.display_name ?? otherMember?.profile?.username ?? "Direct message")
    : (conv?.name ?? (isGlobal ? "Global Chat" : "Chat"));
  const avatar = isDM ? otherMember?.profile?.avatar_url : conv?.image_url;
  const myRole = members.find((m) => m.user_id === userId)?.role;
  const isAdmin = myRole === "owner" || myRole === "admin" || myRole === "mod";

  const memberById = Object.fromEntries(members.map((m) => [m.user_id, m]));

  const friendlyError = (e: any): string => {
    const msg = String(e?.message ?? "");
    if (msg.includes("BLOCKED_AUTO_MUTE")) return t("community.mutedAuto");
    if (msg.includes("BLOCKED_PROFANITY")) {
      const m = msg.match(/Verwarnung\s+(\d+)/);
      const n = m ? m[1] : "?";
      return t("community.profanityWarning", { n });
    }
    if (msg.includes("row-level security")) return t("community.mutedOrBanned");
    return msg || t("community.sendFailed");
  };

  const handleSend = async () => {
    if (!userId) return;
    const txt = input.trim();
    if (!txt || sending) return;
    if (cooldown > 0) {
      toast.error(t("community.cooldownWait", { s: cooldown }));
      return;
    }
    setSending(true);
    setInput("");
    try {
      await sendMessage({ conversationId, senderId: userId, content: txt, replyToId: replyTo?.id });
      setReplyTo(null);
      setCooldown(COOLDOWN_SECONDS);
    } catch (e: any) {
      toast.error(friendlyError(e));
      setInput(txt);
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  const handleImage = async (file: File) => {
    if (!userId) return;
    try {
      setSending(true);
      const url = await uploadChatImage(file, userId, conversationId);
      await sendMessage({
        conversationId,
        senderId: userId,
        imageUrl: url,
        replyToId: replyTo?.id,
      });
      setReplyTo(null);
    } catch (e: any) {
      toast.error(e?.message ?? "Upload failed");
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (m: Message) => {
    const { error } = await supabase
      .from("messages")
      .update({ deleted_at: new Date().toISOString(), content: null, image_url: null })
      .eq("id", m.id);
    if (error) toast.error(error.message);
    setActionMsg(null);
  };

  const handleCopy = (m: Message) => {
    if (m.content) navigator.clipboard.writeText(m.content);
    toast.success("Copied");
    setActionMsg(null);
  };

  const refreshMembers = () =>
    qc.invalidateQueries({ queryKey: ["community", "members", conversationId] });

  const handleTimeout = async (targetUserId: string, days: number) => {
    const until = new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString();
    // Ensure row exists (global chat members are auto-added; for safety upsert)
    const { error: upErr } = await supabase.from("conversation_members").upsert(
      {
        conversation_id: conversationId,
        user_id: targetUserId,
        muted_until: until,
        role: "member",
      },
      { onConflict: "conversation_id,user_id" },
    );
    if (upErr) {
      toast.error(upErr.message);
      return;
    }
    toast.success(t("community.timeoutSet", { days }));
    setActionMsg(null);
    refreshMembers();
  };

  const handleBan = async (targetUserId: string) => {
    const { error } = await supabase
      .from("conversation_members")
      .upsert(
        { conversation_id: conversationId, user_id: targetUserId, banned: true, role: "member" },
        { onConflict: "conversation_id,user_id" },
      );
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Nutzer gebannt");
    setActionMsg(null);
    refreshMembers();
  };

  const handleUnban = async (targetUserId: string) => {
    const { error } = await supabase
      .from("conversation_members")
      .update({ banned: false, muted_until: null })
      .eq("conversation_id", conversationId)
      .eq("user_id", targetUserId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Aufgehoben");
    setActionMsg(null);
    refreshMembers();
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-background">
      {/* Header */}
      <header className="glass-strong flex items-center gap-3 border-b border-border/40 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
        <button
          onClick={() => navigate({ to: "/community" })}
          className="flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="relative">
          {avatar ? (
            <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
          ) : isGlobal ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-primary/30 to-primary/10">
              <Globe2 className="h-4 w-4 text-primary" />
            </div>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary text-sm font-semibold">
              {conv?.type === "group" ? (
                <Hash className="h-4 w-4 text-muted-foreground" />
              ) : (
                title.charAt(0).toUpperCase()
              )}
            </div>
          )}
          {isDM && otherMember?.profile?.is_online && (
            <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate text-sm font-semibold">
            <span className="truncate">{title}</span>
            {isDM && otherMember?.profile?.subscription_tier === "pro" && (
              <Crown className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400 drop-shadow-[0_0_4px_oklch(0.85_0.18_85/0.6)]" />
            )}
          </p>
          {isDM ? (
            <p className="truncate text-[10px] text-muted-foreground">
              {otherMember?.profile?.is_online ? "Online" : "Offline"}
            </p>
          ) : (
            (() => {
              const onlineCount = members.filter((m) => m.profile?.is_online && !m.banned).length;
              return (
                <p className="truncate text-[10px] text-muted-foreground flex items-center gap-1.5">
                  <span>
                    {members.length} member{members.length !== 1 ? "s" : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    <span>{onlineCount} online</span>
                  </span>
                </p>
              );
            })()
          )}
        </div>
        {conv?.type === "group" && (
          <Link
            to="/community/groups/$id/settings"
            params={{ id: conversationId }}
            className="flex h-9 w-9 items-center justify-center rounded-full transition-transform active:scale-95"
          >
            <Settings className="h-4 w-4" />
          </Link>
        )}
      </header>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <p className="text-sm text-muted-foreground">No messages yet</p>
            <p className="mt-1 text-xs text-muted-foreground/70">
              Say hi to start the conversation
            </p>
          </div>
        )}
        <ul className="space-y-1.5">
          {messages.map((m, i) => {
            const mine = m.sender_id === userId;
            const prev = messages[i - 1];
            const showAvatar = !mine && (!prev || prev.sender_id !== m.sender_id);
            const showTimestamp =
              !prev ||
              new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60_000;
            const senderProf = memberById[m.sender_id]?.profile;
            const repliedTo = m.reply_to_id ? messages.find((x) => x.id === m.reply_to_id) : null;
            return (
              <li key={m.id}>
                {showTimestamp && (
                  <p className="my-3 text-center text-[10px] text-muted-foreground">
                    {format(new Date(m.created_at), "MMM d · HH:mm")}
                  </p>
                )}
                <div
                  className={`flex items-end gap-2 ${mine ? "justify-end" : "justify-start"} animate-fade-in`}
                >
                  {!mine && (
                    <div className="w-7 shrink-0">
                      {showAvatar &&
                        (senderProf?.avatar_url ? (
                          <img
                            src={senderProf.avatar_url}
                            alt=""
                            className="h-7 w-7 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-secondary text-[10px] font-semibold">
                            {(senderProf?.display_name ?? senderProf?.username ?? "?")
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                        ))}
                    </div>
                  )}
                  <button
                    onClick={() => setActionMsg(m)}
                    className={`group max-w-[78%] text-left ${mine ? "items-end" : "items-start"} flex flex-col`}
                  >
                    {!mine && showAvatar && !isDM && (
                      <span className="mb-0.5 ml-3 flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                        {senderProf?.display_name ?? senderProf?.username ?? "User"}
                        {senderProf?.subscription_tier === "pro" && (
                          <Crown className="h-2.5 w-2.5 fill-amber-400 text-amber-400 drop-shadow-[0_0_4px_oklch(0.85_0.18_85/0.6)]" />
                        )}
                      </span>
                    )}
                    <div
                      className={`relative text-sm transition-transform group-active:scale-[0.98] ${
                        m.content?.startsWith("__trade__")
                          ? "bg-transparent p-0"
                          : mine
                            ? "rounded-2xl rounded-br-md bg-primary px-3.5 py-2 text-primary-foreground"
                            : "rounded-2xl rounded-bl-md border border-border/50 bg-card px-3.5 py-2"
                      } ${m.deleted_at ? "italic opacity-60" : ""}`}
                    >
                      {repliedTo && (
                        <div
                          className={`mb-1.5 rounded-lg border-l-2 px-2 py-1 text-[10px] ${mine ? "border-primary-foreground/50 bg-primary-foreground/10" : "border-primary bg-primary/5"}`}
                        >
                          <p className="truncate opacity-80">{repliedTo.content ?? "📷 Photo"}</p>
                        </div>
                      )}
                      {m.deleted_at ? (
                        <span>Message deleted</span>
                      ) : (
                        <>
                          {(() => {
                            const isTrade = m.content?.startsWith("__trade__");
                            if (m.image_url && !isTrade) {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setZoomImg(m.image_url!);
                                  }}
                                  className="block"
                                >
                                  <img
                                    src={m.image_url}
                                    alt=""
                                    className="mb-1 max-h-64 rounded-xl object-cover"
                                  />
                                </button>
                              );
                            }
                            return null;
                          })()}
                          {m.content &&
                            (() => {
                              if (m.content.startsWith("__trade__")) {
                                try {
                                  const t = JSON.parse(m.content.slice("__trade__".length));
                                  return (
                                    <SharedTradeCard
                                      asset={t.asset}
                                      direction={t.direction}
                                      pnl={t.pnl}
                                      tradedAt={t.traded_at}
                                      entry={t.entry}
                                      takeProfit={t.tp ?? t.take_profit ?? t.take_profits?.[0]}
                                      stopLoss={t.sl ?? t.stop_loss}
                                      outcome={t.outcome}
                                      username={t.shared_by ?? t.username}
                                      imageUrl={m.image_url}
                                      currencySymbol={CURRENCY_SYMBOL(t.currency)}
                                      width={240}
                                      onImageClick={
                                        m.image_url ? () => setZoomImg(m.image_url!) : undefined
                                      }
                                    />
                                  );
                                } catch {
                                  return (
                                    <p className="whitespace-pre-wrap break-words">{m.content}</p>
                                  );
                                }
                              }
                              return <p className="whitespace-pre-wrap break-words">{m.content}</p>;
                            })()}
                        </>
                      )}
                    </div>
                  </button>
                </div>
              </li>
            );
          })}
          {typingUsers.length > 0 && (
            <li className="flex items-center gap-2 px-9 py-1 animate-fade-in">
              <div className="flex gap-1 rounded-2xl bg-card border border-border/50 px-3 py-2">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground" />
              </div>
            </li>
          )}
        </ul>
        <div ref={bottomRef} />
      </div>

      {/* Reply preview */}
      {replyTo && (
        <div className="glass flex items-center gap-2 border-t border-border/40 px-4 py-2">
          <Reply className="h-3.5 w-3.5 text-primary" />
          <p className="flex-1 truncate text-xs text-muted-foreground">
            Replying to: {replyTo.content ?? "Photo"}
          </p>
          <button onClick={() => setReplyTo(null)} className="rounded-full p-1">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Read-only banner */}
      {conv?.write_policy === "admins_only" &&
      !["owner", "admin", "mod"].includes(members.find((m) => m.user_id === userId)?.role ?? "") ? (
        <div className="glass-strong border-t border-border/40 px-4 py-3 text-center text-xs text-muted-foreground">
          🔒 This group is read-only — only admins can send messages.
        </div>
      ) : (
        /* Input */
        <div className="glass-strong border-t border-border/40 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)]">
          {showEmoji && (
            <div className="mb-2 flex flex-wrap gap-2 rounded-2xl border border-border/40 bg-card p-2">
              {EMOJIS.map((e) => (
                <button
                  key={e}
                  onClick={() => {
                    setInput((v) => v + e);
                    setShowEmoji(false);
                    inputRef.current?.focus();
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-xl transition-transform active:scale-90 hover:bg-secondary"
                >
                  {e}
                </button>
              ))}
            </div>
          )}
          <div className="flex items-end gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-transform active:scale-95"
              aria-label="Attach image"
            >
              <ImageIcon className="h-4 w-4" />
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImage(f);
                e.target.value = "";
              }}
            />
            <button
              onClick={async () => {
                setTradePicker(true);
                if (trades.length === 0 && userId) {
                  setLoadingTrades(true);
                  const { data } = await supabase
                    .from("trades")
                    .select(
                      "id,title,asset,direction,entry,stop_loss,take_profit,pnl,rr,outcome,image_url,traded_at",
                    )
                    .eq("user_id", userId)
                    .order("traded_at", { ascending: false })
                    .limit(50);
                  setTrades(data ?? []);
                  setLoadingTrades(false);
                }
              }}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-transform active:scale-95"
              aria-label="Share trade"
            >
              <BarChart3 className="h-4 w-4" />
            </button>
            <button
              onClick={() => setShowEmoji((v) => !v)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary transition-transform active:scale-95"
              aria-label="Emoji"
            >
              <Smile className="h-4 w-4" />
            </button>
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                sendTyping();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Message"
              rows={1}
              className="min-h-10 max-h-32 flex-1 resize-none rounded-2xl border border-border/50 bg-card px-4 py-2.5 text-sm outline-none focus:border-primary/50"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || sending || cooldown > 0}
              className="flex h-10 min-w-10 shrink-0 items-center justify-center rounded-full bg-primary px-3 text-primary-foreground transition-all active:scale-95 disabled:opacity-40"
            >
              {cooldown > 0 ? (
                <span className="text-xs font-medium tabular-nums">{cooldown}s</span>
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Action sheet */}
      {actionMsg && (
        <div
          onClick={() => setActionMsg(null)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-background/60 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-md rounded-t-3xl border-t border-border/50 p-3 pb-[max(env(safe-area-inset-bottom),1rem)] animate-fade-in"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <button
              onClick={() => {
                setReplyTo(actionMsg);
                setActionMsg(null);
                inputRef.current?.focus();
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm hover:bg-secondary"
            >
              <Reply className="h-4 w-4" /> Reply
            </button>
            {actionMsg.content && (
              <button
                onClick={() => handleCopy(actionMsg)}
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm hover:bg-secondary"
              >
                <Copy className="h-4 w-4" /> Copy
              </button>
            )}
            {(actionMsg.sender_id === userId || isAdmin) && !actionMsg.deleted_at && (
              <button
                onClick={() => handleDelete(actionMsg)}
                className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-destructive hover:bg-destructive/10"
              >
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
            {isAdmin &&
              actionMsg.sender_id !== userId &&
              !isDM &&
              (() => {
                const target = memberById[actionMsg.sender_id];
                const targetRole = target?.role;
                // Don't allow moderating owner/admin
                if (targetRole === "owner" || targetRole === "admin") return null;
                const isBanned = target?.banned;
                const isMuted = target?.muted_until && new Date(target.muted_until) > new Date();
                return (
                  <>
                    <div className="mt-2 mb-1 px-4 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Moderation
                    </div>
                    {(isBanned || isMuted) && (
                      <button
                        onClick={() => handleUnban(actionMsg.sender_id)}
                        className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm hover:bg-secondary"
                      >
                        <ShieldOff className="h-4 w-4" /> Bann / Timeout aufheben
                      </button>
                    )}
                    {[5, 15, 30].map((d) => (
                      <button
                        key={d}
                        onClick={() => handleTimeout(actionMsg.sender_id, d)}
                        className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm hover:bg-secondary"
                      >
                        <Clock className="h-4 w-4" /> Timeout {d} Tage
                      </button>
                    ))}
                    {!isBanned && (
                      <button
                        onClick={() => handleBan(actionMsg.sender_id)}
                        className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm text-destructive hover:bg-destructive/10"
                      >
                        <Ban className="h-4 w-4" /> Bannen
                      </button>
                    )}
                  </>
                );
              })()}
          </div>
        </div>
      )}

      {/* Trade picker */}
      {tradePicker && (
        <div
          onClick={() => setTradePicker(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-background/60 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-strong w-full max-w-md rounded-t-3xl border-t border-border/50 p-3 pb-[max(env(safe-area-inset-bottom),1rem)] animate-fade-in max-h-[75vh] overflow-y-auto"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="mb-2 flex items-center justify-between px-2">
              <h3 className="text-sm font-semibold">Trade teilen</h3>
              <button
                onClick={() => setTradePicker(false)}
                className="rounded-full p-1.5 hover:bg-secondary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {loadingTrades ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("common.loading")}
              </p>
            ) : trades.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                {t("community.noTradesInJournal")}
              </p>
            ) : (
              <div className="space-y-1.5">
                {trades.map((t) => {
                  const long = t.direction === "long";
                  const pnl = Number(t.pnl ?? 0);
                  const positive = pnl >= 0;
                  return (
                    <button
                      key={t.id}
                      onClick={async () => {
                        if (!userId) return;
                        const payload = {
                          v: 1,
                          id: t.id,
                          title: t.title,
                          asset: t.asset,
                          direction: t.direction,
                          entry: t.entry,
                          sl: t.stop_loss,
                          tp: t.take_profit,
                          pnl: t.pnl,
                          rr: t.rr,
                          outcome: t.outcome,
                          traded_at: t.traded_at,
                          currency: chatCurrency,
                        };
                        const content = `__trade__${JSON.stringify(payload)}`;
                        try {
                          setSending(true);
                          await sendMessage({
                            conversationId,
                            senderId: userId,
                            content,
                            imageUrl: t.image_url ?? undefined,
                            replyToId: replyTo?.id,
                          });
                          setReplyTo(null);
                          setTradePicker(false);
                        } catch (e: any) {
                          toast.error(friendlyError(e));
                        } finally {
                          setSending(false);
                        }
                      }}
                      className="flex w-full items-center gap-3 rounded-2xl border border-border/40 bg-card px-3 py-2.5 text-left hover:bg-secondary"
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${long ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/15 text-rose-500"}`}
                      >
                        {long ? (
                          <TrendingUp className="h-4 w-4" />
                        ) : (
                          <TrendingDown className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {t.title || t.asset || "Trade"}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {t.asset ?? "—"} · {format(new Date(t.traded_at), "MMM d")}
                        </p>
                      </div>
                      {t.pnl != null && (
                        <span
                          className={`text-sm font-semibold ${positive ? "text-emerald-500" : "text-rose-500"}`}
                        >
                          {positive ? "+" : ""}
                          {pnl.toFixed(2)}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {zoomImg && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-background/95 backdrop-blur-md animate-fade-in"
          onClick={() => setZoomImg(null)}
        >
          <button
            className="absolute right-4 top-12 flex h-10 w-10 items-center justify-center rounded-full bg-secondary"
            onClick={() => setZoomImg(null)}
          >
            <X className="h-5 w-5" />
          </button>
          <img src={zoomImg} alt="" className="max-h-[90vh] max-w-[95vw] object-contain" />
        </div>
      )}
    </div>
  );
}
