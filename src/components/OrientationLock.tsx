import { useEffect, useState } from "react";

export function OrientationLock() {
  const [isLandscape, setIsLandscape] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      // Only lock orientation on actual touch/mobile devices.
      // Desktop & tablet (>=900px shortest side, or no coarse pointer) is always allowed.
      const hasCoarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
      const shortSide = Math.min(window.innerWidth, window.innerHeight);
      const isMobileDevice = hasCoarsePointer && shortSide < 600;
      const isLandscapeMode = isMobileDevice && window.innerWidth > window.innerHeight;
      setIsLandscape(isLandscapeMode);
    };

    checkOrientation();

    window.addEventListener("resize", checkOrientation);
    window.addEventListener("orientationchange", checkOrientation);
    if (window.screen.orientation) {
      window.screen.orientation.addEventListener("change", checkOrientation);
    }

    // Try to lock orientation to portrait
    const tryLock = async () => {
      try {
        const so = window.screen.orientation as unknown as { lock?: (type: string) => Promise<void> };
        if (so?.lock) {
          await so.lock("portrait");
        }
      } catch {
        // Lock not supported or permission denied
      }
    };
    tryLock();

    return () => {
      window.removeEventListener("resize", checkOrientation);
      window.removeEventListener("orientationchange", checkOrientation);
      if (window.screen.orientation) {
        window.screen.orientation.removeEventListener("change", checkOrientation);
      }
      const so = window.screen.orientation as unknown as { unlock?: () => void };
      if (so?.unlock) {
        so.unlock();
      }
    };
  }, []);

  if (!isLandscape) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/95 backdrop-blur-xl"
      style={{ touchAction: "none" }}
    >
      <div className="animate-float mb-6">
        <svg
          width="64"
          height="64"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-primary"
        >
          <rect x="4" y="2" width="16" height="20" rx="3" />
          <path d="M12 18v.01" />
        </svg>
      </div>
      <h2 className="text-xl font-bold text-white">Drehe dein Gerät</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Bitte halte dein Handy im Hochformat
      </p>
    </div>
  );
}
