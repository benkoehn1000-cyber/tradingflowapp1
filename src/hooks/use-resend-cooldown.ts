import { useCallback, useEffect, useRef, useState } from "react";

export function useResendCooldown(seconds = 60) {
  const [remaining, setRemaining] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clear = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const start = useCallback(() => {
    clear();
    setRemaining(seconds);
    timerRef.current = setInterval(() => {
      setRemaining((s) => {
        if (s <= 1) {
          clear();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }, [seconds]);

  useEffect(() => clear, []);

  return { remaining, start, isCoolingDown: remaining > 0 };
}
