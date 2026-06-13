import { useEffect, useState } from "react";

export function OrientationLock() {
  const [isLandscape, setIsLandscape] = useState(false);

  useEffect(() => {
    const checkOrientation = () => {
      const angle = window.screen.orientation?.angle ?? 0;
      const isLandscapeMode = window.innerWidth > window.innerHeight;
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
        // @ts-expect-error - screen.orientation may have lock method
        if (window.screen.orientation?.lock) {
          // @ts-expect-error
          await window.screen.orientation.lock("portrait");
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
      // @ts-expect-error
      if (window.screen.orientation?.unlock) {
        // @ts-expect-error
        window.screen.orientation.unlock();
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
