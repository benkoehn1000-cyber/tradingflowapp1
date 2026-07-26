import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronsRight, Check, Loader2 } from "lucide-react";

interface SwipeConfirmProps {
  label: string;
  confirmedLabel?: string;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
  loading?: boolean;
}

export function SwipeConfirm({
  label,
  confirmedLabel,
  onConfirm,
  disabled,
  loading,
}: SwipeConfirmProps) {
  const { t } = useTranslation();
  const confirmedText = confirmedLabel ?? t("common.confirmed");
  const trackRef = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const startX = useRef(0);
  const maxX = useRef(0);

  const onDown = (clientX: number) => {
    if (disabled || loading || done) return;
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) return;
    maxX.current = rect.width - 56;
    startX.current = clientX;
    setDragging(true);
  };

  const onMove = (clientX: number) => {
    if (!dragging) return;
    const dx = Math.max(0, Math.min(maxX.current, clientX - startX.current));
    setX(dx);
  };

  const onUp = async () => {
    if (!dragging) return;
    setDragging(false);
    if (x >= maxX.current - 4) {
      setX(maxX.current);
      setDone(true);
      try {
        await onConfirm();
      } catch {
        setDone(false);
        setX(0);
      }
    } else {
      setX(0);
    }
  };

  const progress = maxX.current > 0 ? x / maxX.current : 0;

  return (
    <div
      ref={trackRef}
      className={`relative h-14 w-full select-none overflow-hidden rounded-2xl border border-border bg-secondary/60 ${
        disabled || loading ? "opacity-60" : ""
      }`}
      onMouseMove={(e) => onMove(e.clientX)}
      onMouseUp={onUp}
      onMouseLeave={onUp}
      onTouchMove={(e) => onMove(e.touches[0].clientX)}
      onTouchEnd={onUp}
    >
      <div
        className="absolute inset-y-0 left-0 bg-primary/25 transition-[width]"
        style={{ width: `${progress * 100}%`, transitionDuration: dragging ? "0ms" : "200ms" }}
      />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm font-semibold text-muted-foreground">
        {done ? confirmedLabel : label}
      </div>
      <div
        className="absolute top-1 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-lg"
        style={{
          left: `${4 + x}px`,
          transition: dragging ? "none" : "left 200ms",
          touchAction: "none",
        }}
        onMouseDown={(e) => onDown(e.clientX)}
        onTouchStart={(e) => onDown(e.touches[0].clientX)}
      >
        {loading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : done ? (
          <Check className="h-5 w-5" />
        ) : (
          <ChevronsRight className="h-5 w-5" />
        )}
      </div>
    </div>
  );
}
