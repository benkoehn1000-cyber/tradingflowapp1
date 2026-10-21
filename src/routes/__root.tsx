import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";

import { useEffect } from "react";

import appCss from "../styles.css?url";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { clearAccessSnapshot } from "@/lib/subscription-cache";

import { OrientationLock } from "@/components/OrientationLock";
import { OfflineBanner } from "@/components/OfflineBanner";
import { useTranslation } from "react-i18next";
import { CONTACT, isTodo } from "@/lib/app-info";
import "@/i18n";

function NotFoundComponent() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass max-w-sm rounded-3xl p-8 text-center">
        <h1 className="text-6xl font-bold text-gradient">404</h1>
        <p className="mt-3 text-sm text-muted-foreground">{t("errors.notFoundText")}</p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
        >
          {t("errors.back")}
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error: cause }: ErrorComponentProps) {
  const error = cause instanceof Error ? cause : new Error(String(cause));

  const { t } = useTranslation();
  console.error(error);

  // Stale chunk after a new deploy: dynamic import fails on navigation.
  // Purge caches + service workers, then hard-reload with a cache-busting param.
  useEffect(() => {
    const msg = (error?.message || "").toLowerCase();
    const isChunkError =
      msg.includes("importing a module script failed") ||
      msg.includes("failed to fetch dynamically imported module") ||
      msg.includes("error loading dynamically imported module") ||
      msg.includes("import error") ||
      error?.name === "ChunkLoadError";
    if (!isChunkError || typeof window === "undefined") return;

    const KEY = "tj_chunk_reload_count";
    const count = Number(sessionStorage.getItem(KEY) || 0);
    if (count >= 3) return; // avoid reload loops
    sessionStorage.setItem(KEY, String(count + 1));

    void (async () => {
      try {
        if ("caches" in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {}
      try {
        if ("serviceWorker" in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
      } catch {}
      const url = new URL(window.location.href);
      url.searchParams.set("_r", String(Date.now()));
      window.location.replace(url.toString());
    })();
  }, [error]);


  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="glass max-w-sm rounded-3xl p-8 text-center">
        <h1 className="text-lg font-semibold">{t("errors.errorTitle")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button
          onClick={async () => {
            try {
              sessionStorage.removeItem("tj_chunk_reload_count");
              if ("caches" in window) {
                const keys = await caches.keys();
                await Promise.all(keys.map((k) => caches.delete(k)));
              }
              if ("serviceWorker" in navigator) {
                const regs = await navigator.serviceWorker.getRegistrations();
                await Promise.all(regs.map((r) => r.unregister()));
              }
            } catch {}
            const url = new URL(window.location.href);
            url.searchParams.set("_r", String(Date.now()));
            window.location.replace(url.toString());
          }}

          className="mt-6 rounded-full bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground"
        >
          {t("errors.tryAgain")}
        </button>
        {!isTodo(CONTACT.support) && (
          <div className="mt-3">
            <a
              href={`mailto:${CONTACT.support}`}
              className="text-xs text-muted-foreground underline underline-offset-2"
            >
              {t("errors.contactSupport")}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      {
        name: "viewport",
        content:
          "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no",
      },
      { name: "theme-color", content: "#0a0a0f" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Trading Flow" },
      { name: "format-detection", content: "telephone=no" },
      { title: "Trading Flow" },
      {
        name: "description",
        content: "AI-powered trading journal with chart analysis, stats, goals and coaching.",
      },
      { property: "og:title", content: "Trading Flow" },
      { name: "twitter:title", content: "Trading Flow" },
      {
        property: "og:description",
        content: "AI-powered trading journal with chart analysis, stats, goals and coaching.",
      },
      {
        name: "twitter:description",
        content: "AI-powered trading journal with chart analysis, stats, goals and coaching.",
      },
      {
        property: "og:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0939d72f-2050-4d79-bf4e-4dd080e4ea9e/id-preview-dc1e5993--e879e232-513e-4302-beaf-232875a9b404.lovable.app-1779605710245.png",
      },
      {
        name: "twitter:image",
        content:
          "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/0939d72f-2050-4d79-bf4e-4dd080e4ea9e/id-preview-dc1e5993--e879e232-513e-4302-beaf-232875a9b404.lovable.app-1779605710245.png",
      },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function AuthSync() {
  const router = useRouter();
  const qc = useQueryClient();
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      // Only react to real auth transitions. TOKEN_REFRESHED / INITIAL_SESSION
      // fire on every tab focus and would otherwise re-run loaders + nuke
      // in-progress UI state (e.g. the New Trade flow when returning from
      // the camera).
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") {
        return;
      }
      // A cached access decision must never outlive the account it belongs to.
      if (event === "SIGNED_OUT") clearAccessSnapshot();
      router.invalidate();
      qc.invalidateQueries();
    });
    return () => sub.subscription.unsubscribe();
  }, [router, qc]);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    import("@/lib/register-sw").then(({ registerSW }) => registerSW());
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthSync />

      <OrientationLock />
      <OfflineBanner />
      <Outlet />
      <Toaster theme="dark" position="top-center" />
    </QueryClientProvider>
  );
}
