export function CandlestickLoader({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-end justify-center gap-[6px] ${className}`}
      aria-label="Loading"
      role="status"
    >
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="flex flex-col items-center justify-end"
          style={{
            height: "56px",
            animation: `candle-wave 1.3s ease-in-out infinite`,
            animationDelay: `${i * 110}ms`,
          }}
        >
          {/* Top wick */}
          <div
            className="w-[2px] rounded-full bg-primary"
            style={{
              height: "10px",
              animation: `candle-wick 1.3s ease-in-out infinite`,
              animationDelay: `${i * 110}ms`,
            }}
          />
          {/* Candle body */}
          <div
            className="w-[9px] rounded-[2px] bg-primary"
            style={{
              height: "28px",
              minHeight: "8px",
              animation: `candle-body 1.3s ease-in-out infinite`,
              animationDelay: `${i * 110}ms`,
            }}
          />
          {/* Bottom wick */}
          <div
            className="w-[2px] rounded-full bg-primary"
            style={{
              height: "10px",
              animation: `candle-wick 1.3s ease-in-out infinite`,
              animationDelay: `${i * 110}ms`,
            }}
          />
        </div>
      ))}
      <style>{`
        @keyframes candle-body {
          0%, 100% { height: 20px; opacity: 0.55; transform: scaleY(0.85); }
          50% { height: 44px; opacity: 1; transform: scaleY(1); box-shadow: 0 0 16px color-mix(in oklab, var(--primary) 55%, transparent); }
        }
        @keyframes candle-wick {
          0%, 100% { height: 6px; opacity: 0.45; }
          50% { height: 14px; opacity: 1; }
        }
        @keyframes candle-wave {
          0%, 100% { transform: translateY(2px); }
          50% { transform: translateY(-2px); }
        }
      `}</style>
    </div>
  );
}
