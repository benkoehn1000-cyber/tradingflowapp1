## Ziel
Der News-Kalender soll beim Pfeil-Klick sofort und überall denselben Tag zeigen: Header-Datum, Kalenderauswahl und Event-Liste dürfen nicht mehr auseinanderlaufen.

## Nachgewiesene Ursache
- Die Datenbank enthält die Events für Jun 16/17 korrekt.
- Die gespeicherten Events haben zwei Datumsinformationen:
  - `date`: UTC-Zeitstempel, z. B. `2026-06-17T00:30:00.000Z`
  - `id`: ursprüngliches Quellen-Datum mit Offset, z. B. `2026-06-16T20:30:00-04:00|...`
- Im Frontend wird aktuell je nach Stelle aus `Date`-Objekten, Browser-Zeitzone und UTC-Zeitstempeln ein Tages-Key gebaut. Dadurch kann auf einem Gerät der Event-Tag schon weiter sein, während das angezeigte Header-Datum noch der Vortag ist.

## Fix-Plan
1. **Ein einziger State als Wahrheit**
   - In `src/routes/news.tsx` wird der ausgewählte Tag als reiner String `YYYY-MM-DD` geführt.
   - Header-Datum, Pfeile, Back-to-today, Kalender-Picker und Event-Filter lesen alle nur noch diesen einen Key.

2. **Event-Gruppierung auf Quellen-Kalendertag umstellen**
   - `eventDateKey(event)` nutzt zuerst das ursprüngliche Quellen-Datum aus `event.id` (`YYYY-MM-DD` vor dem ersten `T`).
   - Nur wenn das nicht vorhanden ist, gibt es einen sicheren Fallback auf den UTC-ISO-String.
   - Damit landet ein Event auf dem Kalendertag, auf dem es in der News-Quelle geplant ist, statt abhängig von der Browser-Zeitzone zu springen.

3. **Pfeile vollständig key-basiert lassen**
   - `shiftDay(+1/-1)` bleibt ohne `Date`-Objekt und berechnet nur `YYYY-MM-DD` weiter.
   - Dadurch gibt es keine DST-/Timezone-Verschiebung beim Weiter- oder Zurückklicken.

4. **Datepicker kontrolliert synchronisieren**
   - Der Kalender bekommt `selected`, `month` und `onMonthChange` kontrolliert.
   - Beim Öffnen wird der sichtbare Monat auf den aktuell gewählten Tag gesetzt.
   - Beim Klick im Kalender wird exakt derselbe `YYYY-MM-DD` Key gesetzt wie bei den Pfeilen.

5. **Alten lokalen Cache entschärfen**
   - `economicCalendarCache` aus `localStorage` wird verworfen, wenn er zu alt ist.
   - So sieht der Nutzer nicht kurz alte/vortägige Daten, bevor der Backend-Cache nachlädt.

## Verifikation danach
- `/news` mobile öffnen.
- Pfeil rechts klicken: Header muss sofort den nächsten Tag zeigen.
- Nochmals Pfeil rechts: Header muss sofort `Wed, Jun 17, 2026` zeigen.
- Kalender öffnen und `17` antippen: Header muss ohne zweiten Tap `Wed, Jun 17, 2026` zeigen.
- Prüfen, dass Jun-17-Events aus dem Backend angezeigt werden.
- Prüfen, dass ein Randfall wie `2026-06-16T20:30:00-04:00` nicht mehr wegen UTC/browser-local auf den falschen UI-Tag rutscht.
- Screenshot nach erfolgreicher Prüfung liefern.