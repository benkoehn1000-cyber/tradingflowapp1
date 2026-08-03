import { createFileRoute } from "@tanstack/react-router";
import { getPrivacy } from "@/lib/legal-content";
import { getAppLanguage } from "@/i18n";
import { LegalDoc } from "@/components/LegalDoc";

export const Route = createFileRoute("/legal/privacy")({
  component: PrivacyPage,
  head: () => ({
    meta: [
      { title: "Privacy Policy — Trading Flow" },
      {
        name: "description",
        content: "How Trading Flow collects, uses and protects your personal data.",
      },
      { property: "og:title", content: "Privacy Policy — Trading Flow" },
      {
        property: "og:description",
        content: "How Trading Flow collects, uses and protects your personal data.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://tradingflow.store/legal/privacy" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/privacy" }],
  }),
});

function PrivacyPage() {
  return <LegalDoc doc={getPrivacy(getAppLanguage())} />;
}
