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
          backface-visibility: hidden;
          will-change: transform;
          animation-duration: 4s;
          animation-timing-function: ease-in-out;
          animation-iteration-count: infinite;
        }
        .candlestick-loader svg:nth-child(1) { animation-name: candle-a; }
        .candlestick-loader svg:nth-child(2) { animation-name: candle-b; }
        .candlestick-loader svg:nth-child(3) { animation-name: candle-c; }

        /* Wave sweeps: left->right, right->left, left->right, right->left */
        @keyframes candle-a {
          0%, 0% { transform: translate3d(0, 0, 0); }
          6.25%  { transform: translate3d(0, -10px, 0); }
          12.5%  { transform: translate3d(0, 0, 0); }
          35%    { transform: translate3d(0, 0, 0); }
          41.25% { transform: translate3d(0, -10px, 0); }
          47.5%  { transform: translate3d(0, 0, 0); }
          50%    { transform: translate3d(0, 0, 0); }
          56.25% { transform: translate3d(0, -10px, 0); }
          62.5%  { transform: translate3d(0, 0, 0); }
          85%    { transform: translate3d(0, 0, 0); }
          91.25% { transform: translate3d(0, -10px, 0); }
          97.5%, 100% { transform: translate3d(0, 0, 0); }
        }
        @keyframes candle-b {
          0%, 5%  { transform: translate3d(0, 0, 0); }
          11.25%  { transform: translate3d(0, -10px, 0); }
          17.5%   { transform: translate3d(0, 0, 0); }
          30%     { transform: translate3d(0, 0, 0); }
          36.25%  { transform: translate3d(0, -10px, 0); }
          42.5%   { transform: translate3d(0, 0, 0); }
          55%     { transform: translate3d(0, 0, 0); }
          61.25%  { transform: translate3d(0, -10px, 0); }
          67.5%   { transform: translate3d(0, 0, 0); }
          80%     { transform: translate3d(0, 0, 0); }
          86.25%  { transform: translate3d(0, -10px, 0); }
          92.5%, 100% { transform: translate3d(0, 0, 0); }
        }
        @keyframes candle-c {
          0%, 10% { transform: translate3d(0, 0, 0); }
          16.25%  { transform: translate3d(0, -10px, 0); }
          22.5%   { transform: translate3d(0, 0, 0); }
          25%     { transform: translate3d(0, 0, 0); }
          31.25%  { transform: translate3d(0, -10px, 0); }
          37.5%   { transform: translate3d(0, 0, 0); }
          60%     { transform: translate3d(0, 0, 0); }
          66.25%  { transform: translate3d(0, -10px, 0); }
          72.5%   { transform: translate3d(0, 0, 0); }
          75%     { transform: translate3d(0, 0, 0); }
          81.25%  { transform: translate3d(0, -10px, 0); }
          87.5%, 100% { transform: translate3d(0, 0, 0); }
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
