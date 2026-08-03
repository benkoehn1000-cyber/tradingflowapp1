import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalShell } from "@/components/LegalDoc";
import { CONTACT, getCompanyInfo } from "@/lib/app-info";
import { getAppLanguage } from "@/i18n";
import { Mail, Shield, Scale, Clock } from "lucide-react";

export const Route = createFileRoute("/legal/contact")({
  component: ContactPage,
  head: () => ({
    meta: [
      { title: "Contact & Support — Trading Flow" },
      { name: "description", content: "Reach the Trading Flow support team by email." },
      { property: "og:title", content: "Contact & Support — Trading Flow" },
      { property: "og:description", content: "Reach the Trading Flow support team by email." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tradingflow.store/legal/contact" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/contact" }],
  }),
});

function ContactPage() {
  const { t } = useTranslation();
  const company = getCompanyInfo(getAppLanguage());
  const rows = [
    { icon: Mail, label: t("legal.contactSupport"), value: CONTACT.support },
    { icon: Shield, label: t("legal.contactPrivacy"), value: CONTACT.privacy },
    { icon: Scale, label: t("legal.contactLegal"), value: CONTACT.legal },
  ];
  return (
    <LegalShell title={t("legal.contact")}>
      <div className="space-y-4">
        <p className="px-1 text-sm text-muted-foreground">{t("legal.contactIntro")}</p>
        <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-3xl">
          {rows.map((r) => (
            <a
              key={r.value}
              href={`mailto:${r.value}`}
              className="flex items-center gap-3 px-5 py-4 transition active:scale-[0.99]"
            >
              <div className="rounded-xl bg-primary/15 p-2">
                <r.icon className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{r.label}</p>
                <p className="truncate text-sm font-semibold">{r.value}</p>
              </div>
            </a>
          ))}
        </div>
        <div className="glass-strong flex items-start gap-3 rounded-3xl p-5">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
          <p className="text-sm text-muted-foreground">{t("legal.responseTime")}</p>
        </div>
        <div className="glass-strong rounded-3xl p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">{company.legalName}</p>
          <p>{company.street}</p>
          <p>{company.city}</p>
          <p>{company.country}</p>
        </div>
      </div>
    </LegalShell>
  );
}
