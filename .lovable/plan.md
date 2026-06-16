## Fix-Plan

1. **Eine einzige Tages-Quelle im News-Kalender**
   - `src/routes/news.tsx`: `selectedDay` bleibt der einzige echte Wert (`YYYY-MM-DD`).
   - Header-Datum, Event-Liste, Picker-Auswahl, Pfeile und „Back to today“ werden ausschließlich daraus abgeleitet.
   - Kein separater Date-/Month-Wert darf mehr entscheiden, welcher Tag im Header steht.

2. **Today stabil machen**
   - Einen festen Helper für den News-„Today“-Key verwenden, damit Preview/Browser-Zeitzonen nicht wieder aus `16` plötzlich `15` oder beim Zurückspringen `morgen` machen.
   - „Back to today“ setzt exakt diesen Key und synchronisiert auch den Picker-Monat sofort.
   - Danach muss wieder die `Today`-Anzeige erscheinen.

3. **Pfeile atomar und synchron machen**
   - `Previous`/`Next` setzen nur den `selectedDay`-Key per sicherer Kalenderarithmetik.
   - Zusätzlich wird der Picker-Monat aus demselben neuen Key gesetzt, damit Kalender und Header nicht auseinanderlaufen.
   - Damit darf es nicht mehr passieren, dass Header `16` bleibt, aber die Events vom `17` geladen werden.

4. **Event-Gruppierung bei Quellen-Zeitzone lassen**
   - Events bleiben anhand des Quellen-Datums aus der News-ID gruppiert.
   - Zeiten bleiben anhand der Quellenzeit angezeigt.
   - So bleiben die News „so wie eingetragen“ und springen nicht wegen Browser-Zeitzone auf einen anderen Tag.

5. **Backend-Fenster auf 2 Wochen zurück + 2 Wochen vor erweitern**
   - `src/lib/calendar.functions.ts`: Filterfenster von aktuell `-7 Tage / +14 Tage` auf `-14 Tage / +14 Tage` ändern.
   - Hinweis: Wenn die externe Quelle nur diese Woche liefert, kann der Filter keine fehlenden Daten erfinden; vorhandene/gelieferte Daten werden dann aber nicht mehr nach 7 Tagen abgeschnitten.

## Verifikation
- `/news` öffnen: Start muss `Tue, Jun 16, 2026` + `Today` zeigen.
- Einmal rechter Pfeil: Header muss sofort `Wed, Jun 17, 2026` zeigen, nicht `Tue, Jun 16`.
- Event-Liste muss zum Header passen, z. B. Jun-17/FOMC bei Jun 17.
- Zurück-Pfeil: Header und Events müssen wieder Jun 16 sein.
- „Back to today“ von Jun 17 aus: Header muss Jun 16 sein und `Today` sichtbar.
- Kalender-Picker öffnen: ausgewählter Tag muss dem Header entsprechen.