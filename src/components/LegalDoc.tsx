import { Link, useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ChevronLeft, AlertTriangle } from "lucide-react";
import { TODO_MARK, isTodo, todoText } from "@/lib/app-info";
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

export function TodoBox({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-sm leading-relaxed text-amber-300">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        <span className="font-semibold">{t("legal.missingInformation")}: </span>
        {children}
      </span>
    </div>
  );
}

/** Splits a line into normal text + the "still to be added" instruction. */
function splitTodo(line: string) {
  if (!isTodo(line)) return { text: line, todo: null as string | null };
  const [before, ...rest] = line.split(TODO_MARK);
  return { text: before.trim(), todo: todoText(rest.join(" ")) };
}

export function LegalDoc({ doc }: { doc: LegalDocContent }) {
  const intro = splitTodo(doc.intro);

  return (
    <LegalShell title={doc.title}>
      <div className="glass-strong space-y-6 rounded-3xl p-5">
        <div className="space-y-2">
          {intro.text && <p className="text-sm text-muted-foreground">{intro.text}</p>}
          {intro.todo && <TodoBox>{intro.todo}</TodoBox>}
        </div>
        {doc.sections.map((s) => (
          <section key={s.h} className="space-y-2">
            <h2 className="text-sm font-semibold">{s.h}</h2>
            <ul className="space-y-1.5">
              {s.b.map((line, i) => {
                const part = splitTodo(line);
                if (!part.todo)
                  return (
                    <li key={i} className="text-sm leading-relaxed text-muted-foreground">
                      {line}
                    </li>
                  );
                return (
                  <li key={i}>
                    <TodoBox>
                      {part.text ? `${part.text} ${part.todo}` : part.todo}
                    </TodoBox>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </LegalShell>
  );
}

