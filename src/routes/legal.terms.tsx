import { createFileRoute } from "@tanstack/react-router";
import { getTerms } from "@/lib/legal-content";
import { getAppLanguage } from "@/i18n";
import { LegalDoc } from "@/components/LegalDoc";

export const Route = createFileRoute("/legal/terms")({
  component: TermsPage,
  head: () => ({
    meta: [
      { title: "Terms of Service — Trading Flow" },
      { name: "description", content: "The terms that apply when you use the Trading Flow app." },
      { property: "og:title", content: "Terms of Service — Trading Flow" },
      {
        property: "og:description",
        content: "The terms that apply when you use the Trading Flow app.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://tradingflow.store/legal/terms" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/terms" }],
  }),
});

function TermsPage() {
  return <LegalDoc doc={getTerms(getAppLanguage())} />;
}
