export function checklistStreakDisplay(
  calculated: number,
  seed: unknown,
  listId: string | null,
  now = new Date(),
): number {
  if (!seed || typeof seed !== "object") return calculated;
  const value = seed as Record<string, unknown>;
  if (value.list_id !== listId || typeof value.days !== "number" ||
      !Number.isInteger(value.days) || value.days < 0 || typeof value.as_of !== "string") return calculated;
  const start = new Date(`${value.as_of}T00:00:00`);
  if (!Number.isFinite(start.getTime())) return calculated;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (start > today) return calculated;
  let elapsed = 0;
  const cursor = new Date(start);
  while (cursor < today) {
    cursor.setDate(cursor.getDate() + 1);
    if (cursor.getDay() !== 0 && cursor.getDay() !== 6) elapsed += 1;
  }
  // The current weekday may still be unfinished; a missed prior day ends the seed.
  const required = Math.max(0, elapsed - (today.getDay() !== 0 && today.getDay() !== 6 ? 1 : 0));
  if (calculated < required) return calculated;
  return Math.max(calculated, value.days + Math.min(calculated, elapsed));
}