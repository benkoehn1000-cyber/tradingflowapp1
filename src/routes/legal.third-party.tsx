import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalShell, TodoBox } from "@/components/LegalDoc";
import { THIRD_PARTIES, isTodo, todoText } from "@/lib/app-info";
import { getAppLanguage } from "@/i18n";
import { ExternalLink } from "lucide-react";

export const Route = createFileRoute("/legal/third-party")({
  component: ThirdPartyPage,
  head: () => ({
    meta: [
      { title: "Third-party services — Trading Flow" },
      {
        name: "description",
        content: "All external services and processors used by the Trading Flow app.",
      },
      { property: "og:title", content: "Third-party services — Trading Flow" },
      {
        property: "og:description",
        content: "All external services and processors used by the Trading Flow app.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://tradingflow.store/legal/third-party" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/third-party" }],
  }),
});

function ThirdPartyPage() {
  const { t } = useTranslation();
  const lang = getAppLanguage();
  return (
    <LegalShell title={t("legal.thirdParty")}>
      <p className="mb-4 px-1 text-sm text-muted-foreground">{t("legal.thirdPartyIntro")}</p>
      <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-3xl">
        {THIRD_PARTIES.map((p) =>
          isTodo(p.name) ? (
            <div key={p.name} className="space-y-2 px-5 py-4">
              <TodoBox>{todoText(p.name)}</TodoBox>
              <p className="text-xs text-muted-foreground">{p.purpose[lang] ?? p.purpose.en}</p>
            </div>
          ) : (
          <a
            key={p.name}
            href={p.url}
            target="_blank"
            rel="noreferrer"
            className="flex items-start justify-between gap-3 px-5 py-4"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">{p.name}</p>
              <p className="text-xs text-muted-foreground">{p.purpose[lang] ?? p.purpose.en}</p>
            </div>
            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          </a>
          ),
        )}
      </div>
    </LegalShell>
  );
}
