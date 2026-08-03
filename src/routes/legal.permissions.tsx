import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { LegalShell } from "@/components/LegalDoc";
import { PERMISSIONS } from "@/lib/app-info";
import { getAppLanguage } from "@/i18n";
import { Camera, Image as ImageIcon, Mic, Bell, HardDrive } from "lucide-react";

export const Route = createFileRoute("/legal/permissions")({
  component: PermissionsPage,
  head: () => ({
    meta: [
      { title: "App permissions — Trading Flow" },
      {
        name: "description",
        content: "Why Trading Flow asks for camera, photos, microphone and notification access.",
      },
      { property: "og:title", content: "App permissions — Trading Flow" },
      {
        property: "og:description",
        content: "Why Trading Flow asks for camera, photos, microphone and notification access.",
      },
      { property: "og:type", content: "article" },
      { property: "og:url", content: "https://tradingflow.store/legal/permissions" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tradingflow.store/legal/permissions" }],
  }),
});

const ICONS = {
  camera: Camera,
  photos: ImageIcon,
  microphone: Mic,
  notifications: Bell,
  storage: HardDrive,
} as const;

function PermissionsPage() {
  const { t } = useTranslation();
  const lang = getAppLanguage();
  return (
    <LegalShell title={t("legal.permissions")}>
      <p className="mb-4 px-1 text-sm text-muted-foreground">{t("legal.permissionsIntro")}</p>
      <div className="glass-strong divide-y divide-border/40 overflow-hidden rounded-3xl">
        {PERMISSIONS.map((p) => {
          const Icon = ICONS[p.key];
          return (
            <div key={p.key} className="flex items-start gap-3 px-5 py-4">
              <div className="rounded-xl bg-primary/15 p-2">
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{t(`legal.permission.${p.key}`)}</p>
                <p className="text-xs text-muted-foreground">{p.reason[lang] ?? p.reason.en}</p>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 px-1 text-xs text-muted-foreground">{t("legal.permissionsRevoke")}</p>
    </LegalShell>
  );
}
