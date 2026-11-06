import { useSyncExternalStore } from "react";
import { useLocation } from "@tanstack/react-router";
import { APP_ONLY_GATE_ENABLED, isAuthReturn, isDespiaApp, isPublicWebsitePath } from "@/lib/app-platform";
import { AppWebsite } from "./AppWebsite";

const subscribe = () => () => {};
const platformSnapshot = () => isDespiaApp(navigator.userAgent);
const serverSnapshot = () => null;

export function AppPlatformGate({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const native = useSyncExternalStore(subscribe, platformSnapshot, serverSnapshot);
  // Info page currently switched off: everyone sees the app. Flip
  // APP_ONLY_GATE_ENABLED back to true to re-enable it without touching this file.
  if (!APP_ONLY_GATE_ENABLED) return children;
  if (isPublicWebsitePath(location.pathname)) return children;
  // No app/login flash and no loading screen before the device is known.
  if (native === null) return null;
  if (native || isAuthReturn(location.pathname, window.location.search, window.location.hash)) return children;
  // Do not mount app layouts: even signed-in browser visitors see only information.
  return <AppWebsite />;
}