import type { MouseEvent } from "react";
import logoAsset from "@/assets/logo.png.asset.json";

type SharedTradeCardProps = {
  asset?: string | null;
  direction?: "long" | "short" | null;
  pnl?: number | null;
  tradedAt?: string | null;
  imageUrl?: string | null;
  width?: number | string;
  imageCrossOrigin?: "anonymous" | "use-credentials";
  onImageClick?: (event: MouseEvent<HTMLDivElement>) => void;
  rr?: number | null;
  strategy?: string | null;
  takeProfit?: number | null;
  entry?: number | null;
  username?: string | null;
  leverage?: number | null;
  logoSrc?: string;
};

const APP_NAME = "Trading Flow";

const formatPrice = (n: number) => {
  const abs = Math.abs(n);
  const digits = abs >= 1000 ? 2 : abs >= 1 ? 4 : 5;
  return n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export function SharedTradeCard({
  asset,
  direction,
  pnl,
  imageUrl,
  width = 360,
  onImageClick,
  entry,
  takeProfit,
  username,
  leverage,
  logoSrc = logoAsset.url,
}: SharedTradeCardProps) {
  const numericPnl = pnl != null ? Number(pnl) : null;
  const positive = numericPnl != null ? numericPnl >= 0 : null;
  const isLong = direction === "long";

  const BRAND_TEAL = "#5eead4";
  const profitColor = positive ? BRAND_TEAL : positive === false ? "#fb7185" : "#e5e7eb";
  const dirColor = isLong ? BRAND_TEAL : "#fb7185";
  const handle = (username || "trader").replace(/^@/, "");

  const handleImageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onImageClick) return;
    event.preventDefault();
    event.stopPropagation();
    onImageClick(event);
  };

  return (
    <div
      style={{
        width,
        position: "relative",
        overflow: "hidden",
        borderRadius: 22,
        aspectRatio: "9 / 13",
        background: "#050505",
        color: "#fafafa",
        fontFamily: "system-ui, -apple-system, sans-serif",
        border: "1px solid rgba(255,255,255,0.06)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Blurred chart background */}
      {imageUrl && (
        <div
          onClick={handleImageClick}
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            cursor: onImageClick ? "zoom-in" : "default",
          }}
        >
          <div
            data-export-bg="chart-blur"
            style={{
              position: "absolute",
              inset: "-6%",
              backgroundImage: `url("${imageUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              filter: "blur(14px) saturate(1.1) brightness(0.55)",
              opacity: 0.55,
            }}
          />
          {/* Vignette so edges blend into card */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(120% 80% at 50% 40%, transparent 0%, rgba(5,5,5,0.55) 60%, rgba(5,5,5,0.95) 100%)",
            }}
          />
          {/* Bottom fade */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(5,5,5,0.4) 0%, rgba(5,5,5,0.1) 35%, rgba(5,5,5,0.85) 100%)",
            }}
          />
        </div>
      )}

      {/* Watermark — site name, diagonal top-left to bottom-right */}
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          overflow: "hidden",
        }}
      >
        <span
          style={{
            fontSize: 88,
            fontWeight: 900,
            letterSpacing: 2,
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.09)",
            transform: "rotate(55deg)",
            whiteSpace: "nowrap",
          }}
        >
          {APP_NAME} · {APP_NAME}
        </span>
      </div>

      {/* Top bar — site name left, @username right */}
      <div
        style={{
          position: "relative",
          padding: "14px 18px 0",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <img src={logoSrc} alt="" style={{ width: 18, height: 18, objectFit: "contain" }} />
          <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 0.3, color: "#fafafa" }}>
            Trading
            <span style={{ marginLeft: 4, color: "#5eead4", textShadow: "0 0 6px rgba(94,234,212,0.35)" }}>
              Flow
            </span>
          </span>
        </div>
        <span style={{ fontSize: 13, fontWeight: 700, color: "rgba(250,250,250,0.85)" }}>
          @{handle}
        </span>
      </div>

      {/* Main content */}
      <div style={{ position: "relative", padding: "36px 18px 8px", flex: "1 1 0", minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {/* Asset + direction */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <span style={{ fontSize: 34, fontWeight: 900, lineHeight: 1.05, letterSpacing: 0.5 }}>{asset ?? "Trade"}</span>
          {direction && (
            <span
              style={{
                padding: "3px 8px",
                borderRadius: 5,
                fontSize: 11,
                fontWeight: 800,
                color: dirColor,
                background: `${dirColor}1a`,
                border: `1px solid ${dirColor}55`,
                textTransform: "capitalize",
                whiteSpace: "nowrap",
              }}
            >
              {direction}{leverage ? ` ${leverage}x` : ""}
            </span>
          )}
        </div>

        {/* PnL */}
        {numericPnl != null && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.4, textTransform: "uppercase", opacity: 0.6 }}>
              Profit
            </div>
            <div
              style={{
                marginTop: 4,
                fontSize: 34,
                fontWeight: 800,
                color: profitColor,
                lineHeight: 1.05,
                fontVariantNumeric: "tabular-nums",
                whiteSpace: "nowrap",
                textShadow: positive
                  ? "0 0 8px rgba(94,234,212,0.35)"
                  : positive === false
                    ? "0 0 8px rgba(251,113,133,0.35)"
                    : "none",
              }}
            >
              {`${positive ? "+" : ""}${numericPnl.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`}
            </div>
          </div>
        )}

        {/* Spacer pushes price row + image to the bottom */}
        <div style={{ flex: "1 1 auto" }} />

        {/* Entry / Exit — sits ABOVE the user chart image */}
        {(entry != null || takeProfit != null) && (
          <div
            style={{
              position: "relative",
              zIndex: 3,
              marginBottom: 10,
              display: "flex",
              gap: 14,
              padding: "10px 12px",
              borderRadius: 12,
              background: "rgba(5,5,5,0.55)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {entry != null && Number.isFinite(Number(entry)) && (
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, letterSpacing: 0.6, opacity: 0.7, textTransform: "uppercase" }}>Entry</div>
                <div style={{ marginTop: 2, fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {formatPrice(Number(entry))}
                </div>
              </div>
            )}
            {takeProfit != null && Number.isFinite(Number(takeProfit)) && (
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, letterSpacing: 0.6, opacity: 0.7, textTransform: "uppercase" }}>Exit</div>
                <div style={{ marginTop: 2, fontSize: 16, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {formatPrice(Number(takeProfit))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* User chart image — sharp, sits BELOW the numbers */}
        {imageUrl && (
          <div
            style={{
              position: "relative",
              zIndex: 1,
              width: "100%",
              aspectRatio: "16 / 10",
              overflow: "hidden",
              borderRadius: 14,
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <div
              data-export-bg="chart-sharp"
              style={{
                position: "absolute",
                inset: 0,
                backgroundImage: `url("${imageUrl}")`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                maskImage: "radial-gradient(ellipse at center, black 55%, transparent 100%)",
                WebkitMaskImage: "radial-gradient(ellipse at center, black 55%, transparent 100%)",
              }}
            />
          </div>
        )}
      </div>


      {/* Bottom CTA — Download now (single row) */}
      <div
        style={{
          position: "relative",
          margin: "0 14px 14px",
          padding: "11px 16px",
          borderRadius: 14,
          background: "#5eead4",
          color: "#04201c",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 10,
          flexShrink: 0,
          boxShadow: "0 10px 24px rgba(94,234,212,0.45)",
        }}
      >
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
          <path d="M12 3v12" stroke="#04201c" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M6 11l6 6 6-6" stroke="#04201c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M5 20h14" stroke="#04201c" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
        <span style={{ fontSize: 14, fontWeight: 900, letterSpacing: 0.4, lineHeight: 1, whiteSpace: "nowrap" }}>
          Download now
        </span>
      </div>
    </div>
  );
}
