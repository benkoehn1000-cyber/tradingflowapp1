export function CandlestickLoader({ className = "" }: { className?: string }) {
  return (
    <div
      className={`candlestick-loader flex h-16 items-center justify-center gap-[10px] text-primary ${className}`}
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
          aria-hidden="true"
        >
          {/* Top wick */}
          <rect x="6.5" y="8" width="1" height="12" rx="0.5" fill="currentColor" />
          {/* Candle body */}
          <rect x="2" y="20" width="10" height="24" rx="2" fill="currentColor" />
          {/* Bottom wick */}
          <rect x="6.5" y="44" width="1" height="12" rx="0.5" fill="currentColor" />
        </svg>
      ))}
      <style>{`
        .candlestick-loader svg {
          animation: candle-float 2.4s ease-in-out infinite;
          backface-visibility: hidden;
          transform: translate3d(0, 8px, 0);
          will-change: transform;
        }
        .candlestick-loader svg:nth-child(2) {
          animation-delay: 0.2s;
        }
        .candlestick-loader svg:nth-child(3) {
          animation-delay: 0.4s;
        }
        @keyframes candle-float {
          0%, 100% { transform: translate3d(0, 8px, 0); }
          50% { transform: translate3d(0, -8px, 0); }
        }
        @media (prefers-reduced-motion: reduce) {
          .candlestick-loader svg {
            animation: none;
            transform: none;
          }
        }
      `}</style>
    </div>
  );
}
