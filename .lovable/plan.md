## Ziel
Zwei Bugs beheben:
1. News-Kalender zeigt Bank Holiday am falschen Tag (Donnerstag statt Freitag).
2. Im Journal-Trade-Formular wird beim Wählen von "Loss" und nachträglicher Eingabe von z. B. 1000 € der Wert als +1000 statt −1000 gespeichert.

---

## 1) News: Bank-Holiday-Tag korrekt zuordnen

**Problem:** In `src/routes/news.tsx` extrahiert `eventDateKey` den Tag stur aus dem UTC-ISO-String (bzw. aus dem ID-Prefix, der ebenfalls aus dem UTC-ISO gebaut wird). Forex-Factory liefert Termine in US-Eastern-Time, also kann ein Holiday, das eigentlich am Freitag (lokal) ist, als UTC-Zeitstempel auf einen anderen Kalendertag fallen — bei deutscher Zeitzone landet er dann fälschlich am Donnerstag.

**Fix:**
- `eventDateKey` umbauen: nicht mehr regexen, sondern `new Date(event.date)` in der Browser-Zeitzone des Users in `YYYY-MM-DD` umwandeln (über `Intl.DateTimeFormat` mit `timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone`, oder einfacher: `toLocaleDateString("en-CA")` was bereits `YYYY-MM-DD` liefert).
- Damit wird jedes Event (insb. Holidays) in den Tag gebucket, an dem es lokal stattfindet.
- `weekdayIndexFromDateKey` bleibt unverändert (interpretiert reines Datum).

**Zusatzcheck:** In `src/lib/calendar.functions.ts` lassen wir die ±14-Tage-Fensterlogik in Ruhe, da sie nur Stale-Daten filtert — das eigentliche Bucketing erfolgt clientseitig.

## 2) Trade: Loss-Outcome erzwingt negativen P&L

**Problem:** In `src/routes/_authenticated/journal_.new.tsx` setzt der "Loss"-Button den P&L nur dann auf negativ, wenn beim Klick bereits ein positiver Wert eingetragen ist. Wählt der User zuerst "Loss" und tippt erst danach `1000` ein, überschreibt das Input-Feld den Platzhalter `-` und der Wert bleibt positiv → beim Speichern landet +1000 € in der DB.

**Fix:**
- Den P&L-Input nicht mehr direkt mit `setPnl` verdrahten, sondern über einen Wrapper, der `outcome` berücksichtigt:
  - bei `outcome === "loss"`: jeden eingegebenen positiven Zahlenwert automatisch negieren (Anzeige `-1000`).
  - bei `outcome === "win"`: jeden negativen Wert auf den Absolutwert setzen.
  - bei `outcome === "breakeven"`: weiter `0`.
- Beim Wechsel des Outcomes (bestehende Button-Logik) zusätzlich den aktuellen P&L sofort anpassen, damit nachträgliches Umschalten auch greift.
- Vor dem Speichern (im Submit-Handler) als Safety-Net nochmals abgleichen: `outcome === "loss" && pnl > 0` → negieren, analog für `win`.

## Technische Details

- Datei `src/routes/news.tsx`: nur `eventDateKey` (Z. 234–242) anpassen.
- Datei `src/routes/_authenticated/journal_.new.tsx`:
  - neuen Handler `handlePnlChange` einführen, der mit `outcome` arbeitet.
  - `Field`-Aufruf für P&L auf den neuen Handler umstellen.
  - Outcome-Button-Logik um sofortiges Anpassen ergänzen (loss → negativ, win → positiv).
  - Im Save-Pfad (um Z. 353/355) `pnl`-Vorzeichen final erzwingen.

## Nicht im Scope
- Keine Änderungen an Backend-Schemas, RLS, Caching-TTLs oder anderen News-Funktionen.
- Layout/Design des News-Calendars und des Journal-Formulars bleiben unverändert.
