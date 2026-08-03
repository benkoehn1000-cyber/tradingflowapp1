import { createFileRoute } from "@tanstack/react-router";
import { getImprint } from "@/lib/legal-content";
import { getAppLanguage } from "@/i18n";
import { LegalDoc } from "@/components/LegalDoc";

export const Route = createFileRoute("/legal/imprint")({
  component: ImprintPage,
  head: () => ({
    meta: [
      { title: "Imprint — Trading Flow" },
      { name: "description", content: "Legal notice and provider information for Trading Flow." },
      { property: "og:title", content: "Imprint — Trading Flow" },
      {
        property: "og:description",
        content: "Legal notice and provider information for Trading Flow.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://tradingflow.store/legal/imprint" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/imprint" }],
  }),
});

function ImprintPage() {
  return <LegalDoc doc={getImprint(getAppLanguage())} />;
}
