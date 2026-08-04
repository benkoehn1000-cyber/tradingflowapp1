import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalShell, TodoBox } from "@/components/LegalDoc";
import { APP_NAME, APP_VERSION, APP_BUILD, APP_WEBSITE, getCompanyInfo, isTodo, todoText } from "@/lib/app-info";
import { getAppLanguage } from "@/i18n";
import { Info, Globe, FileText, Shield } from "lucide-react";

export const Route = createFileRoute("/legal/about")({
  component: AboutPage,
  head: () => ({
    meta: [
      { title: "About Trading Flow" },
      {
        name: "description",
        content: "App version, provider information and legal documents for Trading Flow.",
      },
      { property: "og:title", content: "About Trading Flow" },
      {
        property: "og:description",
        content: "App version, provider information and legal documents for Trading Flow.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tradingflow.store/legal/about" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/about" }],
  }),
});

function AboutPage() {
  const { t } = useTranslation();
  const company = getCompanyInfo(getAppLanguage());
  return (
    <LegalShell title={t("legal.about")}>
      <div className="space-y-4">
        <div className="glass-strong space-y-1 rounded-3xl p-5 text-center">
          <p className="text-lg font-bold">{APP_NAME}</p>
          <p className="text-sm text-muted-foreground">
            {t("legal.version")} {APP_VERSION} ({APP_BUILD})
          </p>
        </div>
        <div className="glass-strong rounded-3xl p-5 text-sm text-muted-foreground">
          {t("legal.aboutText")}
        </div>
        <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-3xl">
          <a href={APP_WEBSITE} className="flex items-center gap-3 px-5 py-4">
            <Globe className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{APP_WEBSITE}</span>
          </a>
          <Link to="/legal/terms" className="flex items-center gap-3 px-5 py-4">
            <FileText className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{t("legal.terms")}</span>
          </Link>
          <Link to="/legal/privacy" className="flex items-center gap-3 px-5 py-4">
            <Shield className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{t("legal.privacy")}</span>
          </Link>
          <Link to="/legal/imprint" className="flex items-center gap-3 px-5 py-4">
            <Info className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{t("legal.imprint")}</span>
          </Link>
        </div>
        {isTodo(company.legalName) ? (
          <TodoBox>{todoText(company.legalName)}</TodoBox>
        ) : (
          <p className="px-2 text-center text-xs text-muted-foreground">
            © {new Date().getFullYear()} {company.legalName}
          </p>
        )}
        <p className="px-2 text-center text-[11px] text-amber-400">{t("legal.riskWarning")}</p>
      </div>
    </LegalShell>
  );
}
