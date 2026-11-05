import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalShell } from "@/components/LegalDoc";
import { Shield, FileText, Info, Mail, Boxes, KeyRound, Sparkles, SlidersHorizontal, LifeBuoy } from "lucide-react";

export const Route = createFileRoute("/legal/")({
  component: LegalIndex,
  head: () => ({
    meta: [
      { title: "Legal — Trading Flow" },
      {
        name: "description",
        content:
          "Privacy policy, terms of service, imprint, permissions and third-party services of Trading Flow.",
      },
      { property: "og:title", content: "Legal — Trading Flow" },
      {
        property: "og:description",
        content:
          "Privacy policy, terms of service, imprint, permissions and third-party services of Trading Flow.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tradingflow.store/legal" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal" }],
  }),
});

function LegalIndex() {
  const { t } = useTranslation();
  const items = [
    { to: "/legal/privacy", icon: Shield, label: t("legal.privacy") },
    { to: "/legal/terms", icon: FileText, label: t("legal.terms") },
    { to: "/legal/imprint", icon: Info, label: t("legal.imprint") },
    { to: "/legal/third-party", icon: Boxes, label: t("legal.thirdParty") },
    { to: "/legal/permissions", icon: KeyRound, label: t("legal.permissions") },
    { to: "/legal/contact", icon: Mail, label: t("legal.contact") },
    { to: "/legal/support", icon: LifeBuoy, label: t("legal.support") },
    { to: "/legal/about", icon: Sparkles, label: t("legal.about") },
  ] as const;

  return (
    <LegalShell title={t("legal.title")}>
      <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-3xl">
        {items.map((it) => (
          <Link key={it.to} to={it.to} className="flex items-center gap-3 px-5 py-4">
            <div className="rounded-xl bg-primary/15 p-2">
              <it.icon className="h-4 w-4 text-primary" />
            </div>
            <span className="text-sm font-semibold">{it.label}</span>
          </Link>
        ))}
      </div>
      <Link
        to="/settings"
        search={{ tab: "privacy" }}
        className="glass-strong mt-4 flex items-center gap-3 rounded-3xl px-5 py-4"
      >
        <div className="rounded-xl bg-primary/15 p-2">
          <SlidersHorizontal className="h-4 w-4 text-primary" />
        </div>
        <span className="text-sm font-semibold">{t("legal.privacySettings")}</span>
      </Link>
      <p className="mt-4 px-2 text-center text-[11px] text-amber-400">{t("legal.riskWarning")}</p>
    </LegalShell>
  );
}
