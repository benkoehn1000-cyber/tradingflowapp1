## Ziel
Der News-Kalender soll wieder zuverlässig alle ForexFactory-Events zeigen — vergangene Woche, aktuelle Woche und nächste Woche — mit korrektem Wochentag und aktuellen Werten (Actual/Forecast/Previous).

## Ursachenanalyse
`src/lib/calendar.functions.ts` lädt aktuell nur `ff_calendar_thisweek.json` von `nfs.faireconomy.media` (dem offiziellen JSON-Mirror von ForexFactory). Dadurch:
- fehlt die Vor-/Nachwoche komplett → Nutzer sehen nur ein schmales Fenster,
- wenn dieses eine Feed-Request an einer Worker-IP-Ratelimit hängt, ist der Kalender leer,
- Cron-Refresh schreibt bei leerem Ergebnis nichts in `news_cache` → alte Daten bleiben stehen oder es bleibt leer.

Zusätzlich: Das Tages-Bucketing in `src/routes/news.tsx` (`eventDateKey`) nutzt zwar bereits `toLocaleDateString("en-CA")`, aber wenn der Feed selbst leer ist, hilft das nichts.

## Änderungen

### 1) `src/lib/calendar.functions.ts` — mehr Feeds + robuster
- `FEEDS` erweitern auf drei Endpunkte:
  - `ff_calendar_lastweek.json`
  - `ff_calendar_thisweek.json`
  - `ff_calendar_nextweek.json`
- `tryDirect`: bei 404 die URL überspringen statt hart auf `null` zu fallen, damit einzelne fehlende Wochenfeeds die Gesamt­antwort nicht killen.
- Zeitfenster im Aggregator von `-14 .. +14` auf `-10 .. +14 Tage` lassen, aber sicherstellen, dass Events aus allen drei Feeds durch die Dedupe-Logik (`byId`) sauber zusammen­geführt werden.
- Stale-Cache-Fallback beibehalten; zusätzlich pro-Feed-Cache (bereits vorhanden) — dadurch bleibt der Kalender auch bei kurzzeitigen 429ern gefüllt.
- Ergebnis-`fetchedAt` bleibt gleich; kein Schema-Change.

### 2) `src/routes/api/public/hooks/refresh-news.ts` — Cron-Verhalten präzisieren
- Wenn `cal.events.length === 0` NICHT hart abbrechen, sondern nur loggen und den alten Cache stehen lassen (bereits so; unverändert).
- Nach dem Fix wird der Cron mit drei Feeds zuverlässig >0 Events schreiben.

### 3) `src/routes/news.tsx` — kein Code-Change nötig
- `eventDateKey` ist bereits auf lokale Zeitzone umgestellt (Fix aus dem letzten Bugfix).
- Nach dem Feed-Fix zeigt die Woche-Ansicht automatisch die drei Wochen korrekt an, weil die Aggregation der Events schon jetzt korrekt nach Wochentag/Datum sortiert.

### 4) Verifikation
- Nach Deploy: `POST /api/public/hooks/refresh-news` manuell auslösen und prüfen, dass `results.calendar.count` deutlich >100 ist (statt ~30 wie bei nur „thisweek").
- Auf `/news` sollten sichtbar Events der Vorwoche und Nachwoche auftauchen; Holidays (z. B. US Bank Holiday) am korrekten Wochentag.

## Nicht im Scope
- News-Feed (RSS) bleibt unverändert.
- Kein Wechsel auf Scraping von `forexfactory.com` selbst (der offizielle JSON-Mirror ist stabiler und liefert dieselben Daten; Direkt-Scraping würde HTML-Parser + Anti-Bot-Umgehung erfordern).
- Keine Änderung an RLS, Auth, UI oder Filter-Logik.
