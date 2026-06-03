import { useRef, useState, ReactNode } from "react";
import { Loader2, ArrowDown } from "lucide-react";

interface PullToRefreshProps {
  onRefresh: () => void | Promise<void>;
  children: ReactNode;
  threshold?: number;
}

export function PullToRefresh({ onRefresh, children, threshold = 70 }: PullToRefreshProps) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);
  const active = useRef(false);

  const onTouchStart = (e: React.TouchEvent) => {
    if (refreshing) return;
    // Only start when the page is scrolled to the very top
    if ((window.scrollY || document.documentElement.scrollTop) > 0) {
      startY.current = null;
      active.current = false;
      return;
    }
    startY.current = e.touches[0].clientY;
    active.current = true;
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!active.current || startY.current == null || refreshing) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy <= 0) {
      setPull(0);
      return;
    }
    // Dampened pull
    setPull(Math.min(120, dy * 0.5));
  };

  const onTouchEnd = async () => {
    if (!active.current) return;
    active.current = false;
    startY.current = null;
    if (pull >= threshold && !refreshing) {
      setRefreshing(true);
      setPull(60);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPull(0);
      }
    } else {
      setPull(0);
    }
  };

  const progress = Math.min(1, pull / threshold);

  return (
    <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      <div
        className="pointer-events-none fixed left-0 right-0 top-0 z-40 flex justify-center"
        style={{
          transform: `translateY(${Math.max(0, pull - 30)}px)`,
          opacity: pull > 8 || refreshing ? 1 : 0,
          transition: active.current ? "none" : "transform 200ms, opacity 200ms",
        }}
      >
        <div className="mt-2 flex h-10 w-10 items-center justify-center rounded-full glass-strong shadow-lg">
          {refreshing ? (
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          ) : (
            <ArrowDown
              className="h-5 w-5 text-primary transition-transform"
              style={{ transform: `rotate(${progress * 180}deg)` }}
            />
          )}
        </div>
      </div>
      <div
        style={{
          transform: `translateY(${pull}px)`,
          transition: active.current ? "none" : "transform 200ms",
        }}
      >
        {children}
      </div>
    </div>
  );
}
