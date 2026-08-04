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
            animation: `candle-bounce 1.2s ease-in-out infinite`,
            animationDelay: `${i * 120}ms`,
            height: "48px",
          }}
        >
          {/* Wick top */}
          <div
            className="w-[2px] rounded-full bg-primary/80"
            style={{
              height: "10px",
              animation: `candle-wick 1.2s ease-in-out infinite`,
              animationDelay: `${i * 120}ms`,
            }}
          />
          {/* Candle body */}
          <div
            className="w-[8px] rounded-sm bg-primary shadow-[0_0_12px_rgba(var(--primary-rgb),0.45)]"
            style={{
              height: "24px",
              minHeight: "6px",
              animation: `candle-body 1.2s ease-in-out infinite`,
              animationDelay: `${i * 120}ms`,
            }}
          />
          {/* Wick bottom */}
          <div
            className="w-[2px] rounded-full bg-primary/80"
            style={{
              height: "10px",
              animation: `candle-wick 1.2s ease-in-out infinite`,
              animationDelay: `${i * 120}ms`,
            }}
          />
        </div>
      ))}
      <style>{`
        @keyframes candle-body {
          0%, 100% { height: 18px; opacity: 0.7; transform: scaleY(0.75); }
          50% { height: 42px; opacity: 1; transform: scaleY(1); box-shadow: 0 0 18px color-mix(in oklab, var(--primary) 60%, transparent); }
        }
        @keyframes candle-wick {
          0%, 100% { height: 6px; opacity: 0.5; }
          50% { height: 14px; opacity: 1; }
        }
        @keyframes candle-bounce {
          0%, 100% { transform: translateY(4px); }
          50% { transform: translateY(-4px); }
        }
      `}</style>
    </div>
  );
}
