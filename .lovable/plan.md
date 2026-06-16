## Root-cause analysis

### What the correct date should be
- The news calendar should use one canonical calendar day for all UI state.
- When the user is on Jun 16 and taps the right arrow, the header and selected date must immediately become `Wed, Jun 17, 2026`.
- When the user selects `17` in the date picker, the header must immediately show `Wed, Jun 17, 2026` without needing a second tap.

### What is currently displayed
- Runtime evidence from the preview showed the page initially treated `Mon, Jun 15, 2026` as “today”, even though the system/current date for this task is Jun 16.
- After one right-arrow click, the header displayed `Tue, Jun 16, 2026`.
- The open date picker showed:
  - month: `June 2026`
  - `15` marked as today
  - `16` selected
  - `17` visible but not selected

### Evidence from database/cache
- `public.news_cache` contains calendar data under key `calendar`.
- Current cached event range: `2026-06-14T22:30:00.000Z` through `2026-06-19T14:30:00.000Z`, 104 events.
- Cached event counts:
  - Jun 15 UTC: 18 events
  - Jun 16 UTC: 27 events
  - Jun 17 UTC: 24 events
- Jun 17 cache rows exist and are valid, e.g. `2026-06-17T18:00:00.000Z` for FOMC events.
- Therefore the missing/wrong displayed day is not caused by absent database rows.

### Evidence from backend processing
- `src/lib/calendar.functions.ts`
  - raw upstream event dates are parsed with `new Date(raw.date)` and normalized to UTC ISO using `new Date(t).toISOString()`.
  - example source IDs preserve original upstream offset such as `2026-06-17T14:00:00-04:00|USD|FOMC Statement|High`, then store `date: 2026-06-17T18:00:00.000Z`.
- `src/routes/api/public/hooks/refresh-news.ts`
  - writes the normalized calendar payload into `news_cache`.
- This backend path is internally consistent: events are stored as instants in UTC.

### Where the incorrect transformation occurs
The incorrect behavior is in the frontend News page, where multiple incompatible date concepts are mixed:

1. `src/routes/news.tsx`
   - `todayDateKey()` uses `new Date()` plus browser-local `getFullYear/getMonth/getDate`.
   - `dateKeyToCalendarDate()` creates a local Date at noon from a `YYYY-MM-DD` key.
   - `eventDateKey()` parses UTC ISO event instants and then converts them back to a browser-local date key.
   - `formatTime()` displays event time using browser-local `toLocaleTimeString`.

2. `src/components/ui/calendar.tsx`
   - the date picker uses `react-day-picker`, whose `today` modifier is based on runtime/browser date.
   - `CalendarDayButton` derives `data-day-key` from `day.date.getFullYear/getMonth/getDate`, i.e. local calendar fields.

Runtime confirmed this mismatch: the date picker marked `15` as today while the expected product date was `16`. Because the News page and DayPicker derive “today” from the browser/runtime environment instead of one canonical app/calendar timezone, the UI can be one day behind in environments where the runtime clock/timezone is behind the expected day.

### Why previous fixes failed
- Previous fixes focused on click extraction (`data-day-key`, `onDayClick`) and arrow arithmetic.
- Those improve how a clicked button is read, but they do not solve the deeper inconsistency: the selected/today date, event grouping, and display are still based on different timezone assumptions.
- Also, the current `<Calendar>` usage only handles `onDayClick`; it does not provide a controlled `month`/`onMonthChange` or canonical `onSelect` flow. That can leave DayPicker’s internal state and the News page state loosely coupled.

## Smallest fix to implement

### 1. Add canonical calendar-date helpers in `src/routes/news.tsx`
- Keep date state as `YYYY-MM-DD`/`CalendarDay`, not as arbitrary Date objects.
- Introduce one explicit calendar timezone constant for the economic calendar display, matching the source schedule semantics: `America/New_York`.
- Add helper functions that format/extract date keys with `Intl.DateTimeFormat(..., { timeZone: CALENDAR_TIME_ZONE })`.
- Use those helpers for:
  - `todayDateKey()`
  - `eventDateKey(event)`
  - `formatTime(event.date)`

### 2. Make the picker fully controlled from the same key
In `src/routes/news.tsx`:
- Pass `selected={dateKeyToCalendarDate(selectedDay.key)}` as now.
- Add a controlled picker month state or derive `month={dateKeyToCalendarDate(selectedDay.key)}` when opening.
- Add `onSelect={(date) => setSelectedDay(calendarDayFromKey(dateKeyFromLocalDate(date)))}`.
- Keep `onDayClick` as a fallback if needed, but it should use the same canonical key conversion.
- Close the popover immediately after selection.

### 3. Keep arrow navigation simple and key-based
- Keep `shiftDay(delta)` using `addDaysToDateKey(current.key, delta)`.
- This avoids Date mutation and DST issues for previous/next day navigation.

### 4. Do not change backend/database schema
- No migration is needed.
- Database/cache data is valid; this is a frontend date-normalization issue.

## Verification plan after implementation

### Runtime checks
- Open `/news` at mobile viewport.
- Confirm initial selected date matches canonical calendar date.
- Click right arrow from Jun 16 and confirm header becomes `Wed, Jun 17, 2026` immediately.
- Open date picker, tap `17`, confirm header becomes `Wed, Jun 17, 2026` immediately with no second tap.
- Confirm date picker selected state matches the header.
- Confirm Jun 17 events are shown from cached rows, including FOMC events if current filters allow USD/High.

### Edge checks
- Check boundary around events stored near midnight UTC, e.g. source IDs like `2026-06-16T20:30:00-04:00` normalized to `2026-06-17T00:30:00.000Z`, and confirm they display on the intended calendar source day.
- Check previous/next arrows across month boundaries.
- Check no regressions to the separate authenticated trading calendar page, which uses trade-local dates and should remain unchanged.

### Final output
- Provide a concise summary of:
  - root cause
  - exact code fix
  - verified pages/components
  - timezone edge-case result