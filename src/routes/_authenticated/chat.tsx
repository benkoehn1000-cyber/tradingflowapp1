import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import ReactMarkdown from "react-markdown";
import { supabase } from "@/integrations/supabase/client";
import { chatAssistant } from "@/lib/ai.functions";
import { Send, Loader2, Sparkles } from "lucide-react";

export const Route = createFileRoute("/_authenticated/chat")({ component: ChatPage });

type Msg = { id: string; role: "user" | "assistant"; content: string; created_at: string };

function ChatPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const send = useServerFn(chatAssistant);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const { data: messages = [] } = useQuery({
    queryKey: ["chat"],
    queryFn: async (): Promise<Msg[]> => {
      const { data } = await supabase
        .from("chat_messages")
        .select("id,role,content,created_at")
        .order("created_at", { ascending: true });
      return (data as Msg[]) ?? [];
    },
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleSend = async () => {
    const txt = input.trim();
    if (!txt || sending) return;
    setInput("");
    setSending(true);
    try {
      await send({ data: { message: txt } });
      await qc.invalidateQueries({ queryKey: ["chat"] });
    } finally {
      setSending(false);
      inputRef.current?.focus();
    }
  };

  return (
    <div className="flex h-[calc(100vh-6rem)] flex-col px-5 pt-12">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl glass glow">
          <Sparkles className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-lg font-bold">{t("chat.title")}</h1>
          <p className="text-xs text-muted-foreground">{t("addMenu.newTradeDesc")}</p>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto scrollbar-hide pb-4">
        {messages.length === 0 && !sending && (
          <div className="mt-8 text-center">
            <p className="text-sm text-muted-foreground">Ask me anything about trading.</p>
            <div className="mt-4 space-y-2">
              {[
                "What is an Order Block?",
                "How do I improve my discipline?",
                "Explain risk management",
              ].map((q) => (
                <button
                  key={q}
                  onClick={() => setInput(q)}
                  className="block w-full rounded-2xl glass px-4 py-3 text-left text-sm"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} className="flex justify-end">
              <div className="max-w-[80%] rounded-3xl rounded-br-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground">
                {m.content}
              </div>
            </div>
          ) : (
            <div key={m.id} className="text-sm leading-relaxed">
              <div className="prose prose-sm prose-invert max-w-none prose-p:my-2 prose-headings:text-foreground prose-strong:text-foreground prose-code:rounded prose-code:bg-secondary prose-code:px-1 prose-code:py-0.5 prose-code:text-primary prose-code:before:hidden prose-code:after:hidden">
                <ReactMarkdown>{m.content}</ReactMarkdown>
              </div>
            </div>
          ),
        )}

        {sending && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-primary" />
            {t("common.loading")}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div className="glass-strong sticky bottom-0 mb-2 flex items-end gap-2 rounded-3xl p-2">
        <textarea
          ref={inputRef}
          rows={1}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={t("chat.placeholder")}
          className="max-h-32 min-h-[44px] flex-1 resize-none bg-transparent px-3 py-3 text-sm outline-none"
        />
        <button
          onClick={handleSend}
          disabled={!input.trim() || sending}
          className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground disabled:opacity-40"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
