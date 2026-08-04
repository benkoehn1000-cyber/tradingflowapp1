export function CandlestickLoader({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex items-end justify-center gap-[10px] text-primary ${className}`}
      aria-label="Loading"
      role="status"
    >

      {[0, 1, 2].map((i) => (
        <svg
          key={i}
          width="14"
          height="64"
          viewBox="0 0 14 64"
          fill="none"
          style={{
            transformOrigin: "bottom center",
            willChange: "transform, opacity",
            animation: `candle-grow 2.6s cubic-bezier(0.45, 0, 0.55, 1) infinite`,
            animationDelay: `${i * 240}ms`,
          }}
        >
          {/* Top wick */}
          <rect x="6.5" y="0" width="1" height="12" rx="0.5" fill="currentColor" />
          {/* Candle body */}
          <rect x="2" y="12" width="10" height="40" rx="2" fill="currentColor" />
          {/* Bottom wick */}
          <rect x="6.5" y="52" width="1" height="12" rx="0.5" fill="currentColor" />
        </svg>
      ))}
      <style>{`
        @keyframes candle-grow {
          0%, 100% { transform: scaleY(0.55); opacity: 0.45; }
          50% { transform: scaleY(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
