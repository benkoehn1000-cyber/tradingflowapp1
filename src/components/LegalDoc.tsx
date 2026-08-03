import { Link, useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChevronLeft } from "lucide-react";
import type { LegalDocContent } from "@/lib/legal-content";

export function LegalShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { t } = useTranslation();
  return (
    <div className="mx-auto min-h-screen w-full max-w-2xl px-4 pb-24 pt-6">
      <div className="mb-5 flex items-center gap-3">
        <button
          onClick={() => router.history.back()}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-muted-foreground transition active:scale-95"
          aria-label={t("legal.back")}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold">{title}</h1>
      </div>
      {children}
      <div className="mt-8 text-center">
        <Link to="/legal" className="text-xs text-muted-foreground underline">
          {t("legal.allLegalDocuments")}
        </Link>
      </div>
    </div>
  );
}

export function LegalDoc({ doc }: { doc: LegalDocContent }) {
  const { t } = useTranslation();
  const isPlaceholder = (line: string) =>
    /PLACEHOLDER|PLATZHALTER|sustituir|remplacer|sostituire/i.test(line);

  return (
    <LegalShell title={doc.title}>
      <div className="glass-strong space-y-6 rounded-3xl p-5">
        <p className="text-sm text-muted-foreground">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.h} className="space-y-2">
            <h2 className="text-sm font-semibold">{s.h}</h2>
            <ul className="space-y-1.5">
              {s.b.map((line, i) => (
                <li
                  key={i}
                  className={
                    isPlaceholder(line)
                      ? "rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-sm leading-relaxed text-warning"
                      : "text-sm leading-relaxed text-muted-foreground"
                  }
                >
                  {isPlaceholder(line) ? `${t("legal.missingInformation")}: ${line}` : line}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </LegalShell>
  );
}
