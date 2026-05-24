// Haptic feedback for iOS-feel taps.
// Uses Capacitor Haptics if the app runs inside a native shell,
// otherwise falls back to the Web Vibration API (Android/some Safari).
type Style = "light" | "medium" | "heavy" | "success" | "warning" | "error" | "selection";

const DURATIONS: Record<Style, number | number[]> = {
  light: 8,
  medium: 14,
  heavy: 22,
  selection: 6,
  success: [10, 30, 10],
  warning: [20, 40, 20],
  error: [30, 50, 30, 50, 30],
};

let capHaptics: any = null;
if (typeof window !== "undefined") {
  // Lazy-detect Capacitor without making it a hard dependency.
  const w = window as any;
  if (w.Capacitor?.isNativePlatform?.() && w.Capacitor.Plugins?.Haptics) {
    capHaptics = w.Capacitor.Plugins.Haptics;
  }
}

export function haptic(style: Style = "light") {
  try {
    if (capHaptics) {
      if (style === "selection") return capHaptics.selectionChanged();
      if (["success", "warning", "error"].includes(style)) {
        return capHaptics.notification({ type: style });
      }
      return capHaptics.impact({ style: style.charAt(0).toUpperCase() + style.slice(1) });
    }
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(DURATIONS[style]);
    }
  } catch {
    /* noop */
  }
}

export function useHaptics() {
  return { haptic };
}
