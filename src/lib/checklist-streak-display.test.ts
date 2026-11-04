import { describe, expect, it } from "vitest";
import { checklistStreakDisplay } from "./checklist-streak-display";

const seed = { list_id: "trade", days: 18, as_of: "2026-11-04" };
describe("account-specific checklist streak display", () => {
  it("shows the requested 18 days without rewriting completions", () => {
    expect(checklistStreakDisplay(0, seed, "trade", new Date(2026, 10, 4))).toBe(18);
  });
  it("does not change another checklist", () => {
    expect(checklistStreakDisplay(0, seed, "other", new Date(2026, 10, 4))).toBe(0);
  });
  it("ends after a missed weekday", () => {
    expect(checklistStreakDisplay(0, seed, "trade", new Date(2026, 10, 6))).toBe(0);
  });
  it("increments when the next day is completed", () => {
    expect(checklistStreakDisplay(1, seed, "trade", new Date(2026, 10, 5))).toBe(19);
  });
});