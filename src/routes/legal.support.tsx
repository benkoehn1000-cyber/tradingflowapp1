import { createFileRoute } from "@tanstack/react-router";
import { getSupport } from "@/lib/legal-content";
import { getAppLanguage } from "@/i18n";
import { LegalDoc } from "@/components/LegalDoc";

export const Route = createFileRoute("/legal/support")({
  component: SupportPage,
  head: () => ({
    meta: [
      { title: "App Support — Trading Flow" },
      { name: "description", content: "Get help with questions or problems in the Trading Flow app." },
      { property: "og:title", content: "App Support — Trading Flow" },
      { property: "og:description", content: "Get help with questions or problems in the Trading Flow app." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tradingflow.store/legal/support" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/support" }],
  }),
});

function SupportPage() {
  return <LegalDoc doc={getSupport(getAppLanguage())} />;
}
