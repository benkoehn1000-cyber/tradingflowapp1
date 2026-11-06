import { describe, expect, it } from "vitest";
import { APP_ONLY_GATE_ENABLED, isAuthReturn, isDespiaApp, isPublicWebsitePath } from "./app-platform";

describe("Despia-only app presentation", () => {
  it("is switched off for now, so ordinary browsers open the app instead of the info page", () => {
    expect(APP_ONLY_GATE_ENABLED).toBe(false);
  });
  it("recognizes Despia while ordinary Google Chrome and Safari remain website visitors", () => {
    expect(isDespiaApp("Mozilla/5.0 (iPhone) Despia/1.0")).toBe(true);
    expect(isDespiaApp("Mozilla/5.0 (Android) despia")).toBe(true);
    expect(isDespiaApp("Mozilla/5.0 Chrome/140.0 Safari/537.36")).toBe(false);
    expect(isDespiaApp("Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1")).toBe(false);
  });
  it("keeps legal and support URLs public but not login or trading screens", () => {
    expect(isPublicWebsitePath("/legal/support")).toBe(true);
    expect(isPublicWebsitePath("/legal/terms")).toBe(true);
    expect(isPublicWebsitePath("/legal")).toBe(true);
    expect(isPublicWebsitePath("/dashboard")).toBe(false);
    expect(isPublicWebsitePath("/login")).toBe(false);
    expect(isPublicWebsitePath("/legal-bypass")).toBe(false);
  });
  it("still tells the Despia app apart from an ordinary browser while the info page is off", () => {
    expect(isDespiaApp("Mozilla/5.0 (iPhone) Despia/1.0")).toBe(true);
    expect(isDespiaApp("Mozilla/5.0 Chrome/140.0 Safari/537.36")).toBe(false);
  });
  it("allows only authentication return URLs, not protected pages with fake callback parameters", () => {
    expect(isAuthReturn("/login", "?code=callback", "")).toBe(true);
    expect(isAuthReturn("/", "", "#access_token=callback")).toBe(true);
    expect(isAuthReturn("/login", "", "")).toBe(false);
    expect(isAuthReturn("/dashboard", "?code=callback", "")).toBe(false);
  });
});