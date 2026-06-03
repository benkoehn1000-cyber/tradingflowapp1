## Ziel

Die ganze App auf 5 Sprachen bringen: **EN (default), DE, FR, ES, IT**. Sprache wird im Onboarding über die Country-Auswahl gesetzt (DE→Deutsch, AT/CH→Deutsch, FR→Französisch, ES→Spanisch, IT→Italienisch, alles andere→Englisch) und kann später in Settings geändert werden.

## Umfang (sehr groß – ca. 7000 Zeilen Code)

Damit das sauber wird, mache ich es in **zwei Schritten** innerhalb derselben Auslieferung:

### Schritt 1 – Infrastruktur + Kern-UI (in dieser Runde)
1. `i18next` + `react-i18next` installieren
2. `src/i18n/index.ts` mit Setup + LanguageDetector (liest aus `profiles.country` / localStorage)
3. `src/i18n/locales/{en,de,fr,es,it}.json` mit allen Keys
4. Spalte `language` in `profiles` (Migration), wird beim Country-Speichern automatisch gesetzt
5. `LanguageSwitcher` in Settings (oben)
6. Übersetzt: **Onboarding, BottomNav, Settings, Login, Dashboard-Header, Goals, Journal-Liste, Chat-Header, Community-Liste, News-Header, Add-Menü**

### Schritt 2 – Restliche Detail-Seiten (direkt im Anschluss, gleiche Runde)
- `journal_.new.tsx`, `journal_.$tradeId.tsx`, `dashboard.tsx` (Charts/Cards), `news.tsx` (Filter), `community_.*` (Group settings, create, conversation), `goals.tsx` Detail-Modals, alle Toast-Messages, alle AlertDialogs

## Country → Language Mapping

```text
DE, AT, CH (de-Speaker) → de
FR, BE, LU              → fr
ES, MX, AR              → es
IT                      → it
alle anderen            → en
```

In Settings: manueller Override per Dropdown (5 Sprachen).

## Technische Details

- **Stack**: `i18next` + `react-i18next` + `i18next-browser-languagedetector`
- **Pattern**: `const { t } = useTranslation(); <h1>{t("dashboard.title")}</h1>`
- **Keys flach + namespaced**: `common.cancel`, `onboarding.welcome.title`, `goals.newGoal.title` etc.
- **Reihenfolge**: Migration → install → i18n setup → JSON-Dateien → Routen umstellen
- **Dynamische Inhalte** (User-Eingaben, AI-Antworten, News-Artikel von externer API): bleiben in Originalsprache – nur UI-Chrome wird übersetzt
- **Toasts/Errors**: ja, werden übersetzt
- **Date/Number Formatting**: `Intl.DateTimeFormat(i18n.language)` für lokales Datumsformat

## Risiken / Hinweise

- Das ist viel Code – ich werde pro Datei das gesamte sichtbare Englisch/Deutsch durch `t(...)` ersetzen. Bei so vielen Strings können einzelne übersehen werden; wenn dir etwas auffällt, sag bescheid und ich fixe es nach.
- Übersetzungen mache ich selbst (kein Übersetzungs-Service); FR/ES/IT werden grammatikalisch korrekt, aber nicht von Muttersprachlern geprüft.

Soll ich starten?