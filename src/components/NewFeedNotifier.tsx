import { useEffect, useRef } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { NewsTweet } from "@/lib/news-feed.functions";

/**
 * Subscribes to news_cache realtime updates and shows a toast when a new
 * feed item arrives. Tapping the toast navigates to the news feed.
 */
export function NewFeedNotifier() {
  const router = useRouter();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const lastTopIdRef = useRef<string | null>(null);
  const initializedRef = useRef(false);

  useEffect(() => {
    const ch = supabase
      .channel("news_feed_notifier")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "news_cache", filter: "key=eq.feed" },
        (payload) => {
          const items = ((payload.new as { data?: { items?: NewsTweet[] } } | null)?.data?.items) ?? [];
          const top = items[0];
          if (!top) return;
          const topId = String(top.id ?? top.link ?? top.title ?? "");
          // First event after mount: just remember the baseline; don't toast.
          if (!initializedRef.current) {
            initializedRef.current = true;
            lastTopIdRef.current = topId;
            return;
          }
          if (topId === lastTopIdRef.current) return;
          lastTopIdRef.current = topId;

          // Skip if user already viewing the news feed.
          if (pathname.startsWith("/news")) {
            qc.invalidateQueries({ queryKey: ["news-feed-cache"] });
            return;
          }

          const preview = (top.title ?? top.summary ?? "").slice(0, 80);
          toast.info("Neuer News-Feed", {
            description: preview || "Tippe, um den neuen Beitrag zu öffnen.",
            action: {
              label: "Öffnen",
              onClick: () => {
                router.navigate({ to: "/news" });
              },
            },
          });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(ch);
    };
  }, [router, qc, pathname]);

  return null;
}
