import { describe, expect, it } from "vitest";
import { withTimeout } from "./with-timeout";

describe("bounded wait", () => {
  it("passes through an answer that arrives in time", async () => {
    await expect(withTimeout(Promise.resolve("pro"), 50, "check")).resolves.toBe("pro");
  });
  it("rejects a wait that never answers instead of hanging", async () => {
    const never = new Promise<string>(() => {});
    await expect(withTimeout(never, 20, "check")).rejects.toThrow("check timed out after 20ms");
  });
  it("passes a failure through without waiting for the limit", async () => {
    await expect(withTimeout(Promise.reject(new Error("no answer")), 500, "check")).rejects.toThrow(
      "no answer",
    );
  });
});
