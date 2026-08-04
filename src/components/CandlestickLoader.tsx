export function CandlestickLoader({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-end justify-center gap-[10px] ${className}`}
      aria-label="Loading"
      role="status"
    >
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="flex flex-col items-center justify-end"
          style={{
            height: "56px",
            transformOrigin: "bottom center",
            willChange: "transform, opacity",
            animation: `candle-pulse 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite`,
            animationDelay: `${i * 220}ms`,
          }}
        >
          {/* Top wick */}
          <div
            className="h-[10px] w-[2px] rounded-full bg-primary"
            style={{
              transformOrigin: "bottom center",
              willChange: "transform, opacity",
              animation: `candle-wick 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite`,
              animationDelay: `${i * 220}ms`,
            }}
          />
          {/* Candle body */}
          <div
            className="h-[32px] w-[10px] rounded-[2px] bg-primary"
            style={{
              transformOrigin: "bottom center",
              willChange: "transform, opacity",
              animation: `candle-body 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite`,
              animationDelay: `${i * 220}ms`,
            }}
          />
          {/* Bottom wick */}
          <div
            className="h-[10px] w-[2px] rounded-full bg-primary"
            style={{
              transformOrigin: "top center",
              willChange: "transform, opacity",
              animation: `candle-wick 2.4s cubic-bezier(0.45, 0, 0.55, 1) infinite`,
              animationDelay: `${i * 220}ms`,
            }}
          />
        </div>
      ))}
      <style>{`
        @keyframes candle-body {
          0%, 100% { transform: scaleY(0.55); opacity: 0.5; }
          50% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes candle-wick {
          0%, 100% { transform: scaleY(0.4); opacity: 0.4; }
          50% { transform: scaleY(1); opacity: 1; }
        }
        @keyframes candle-pulse {
          0%, 100% { opacity: 0.85; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
