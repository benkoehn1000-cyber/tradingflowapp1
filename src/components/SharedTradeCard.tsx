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
  imageCrossOrigin,
  onImageClick,
  entry,
  takeProfit,
  username,
  leverage,
}: SharedTradeCardProps) {
  const numericPnl = pnl != null ? Number(pnl) : null;
  const positive = numericPnl != null ? numericPnl >= 0 : null;
  const isLong = direction === "long";

  const profitColor = positive ? "#34d399" : positive === false ? "#fb7185" : "#e5e7eb";
  const dirColor = isLong ? "#34d399" : "#fb7185";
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
          <img
            src={imageUrl}
            alt=""
            crossOrigin={imageCrossOrigin}
            style={{
              position: "absolute",
              inset: "-6%",
              width: "112%",
              height: "112%",
              objectFit: "cover",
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

      {/* Watermark username */}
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
            fontSize: 72,
            fontWeight: 900,
            letterSpacing: 8,
            textTransform: "uppercase",
            color: "rgba(255,255,255,0.045)",
            transform: "rotate(-22deg)",
            whiteSpace: "nowrap",
          }}
        >
          @{handle} · @{handle}
        </span>
      </div>

      {/* Top username (replaces Bybit wordmark) */}
      <div
        style={{
          position: "relative",
          padding: "14px 18px 0",
          display: "flex",
          alignItems: "center",
          gap: 8,
        }}
      >
        <img src={logoAsset.url} alt="" style={{ width: 18, height: 18, objectFit: "contain" }} />
        <span style={{ fontSize: 14, fontWeight: 800, letterSpacing: 0.3, color: "#fafafa" }}>
          @{handle}
        </span>
      </div>

      {/* Main content */}
      <div style={{ position: "relative", padding: "18px 18px 8px", flex: "1 1 0", minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
        {/* Asset + direction */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.05 }}>{asset ?? "Trade"}</span>
          {direction && (
            <span
              style={{
                padding: "4px 9px",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 700,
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
              }}
            >
              {`${positive ? "+" : ""}${numericPnl.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`}
            </div>
          </div>
        )}

        {/* Entry / Exit */}
        <div style={{ marginTop: 14, display: "flex", flexDirection: "column", gap: 8, maxWidth: "60%" }}>
          {entry != null && Number.isFinite(Number(entry)) && (
            <div>
              <div style={{ fontSize: 10, letterSpacing: 0.6, opacity: 0.55, textTransform: "none" }}>Entry Price</div>
              <div style={{ marginTop: 2, fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {formatPrice(Number(entry))}
              </div>
            </div>
          )}
          {takeProfit != null && Number.isFinite(Number(takeProfit)) && (
            <div>
              <div style={{ fontSize: 10, letterSpacing: 0.6, opacity: 0.55 }}>Exit Price</div>
              <div style={{ marginTop: 2, fontSize: 15, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
                {formatPrice(Number(takeProfit))}
              </div>
            </div>
          )}
        </div>

        {/* Logo (where rocket sits in reference) */}
        <img
          src={logoAsset.url}
          alt=""
          style={{
            position: "absolute",
            right: 14,
            bottom: 12,
            width: "40%",
            maxWidth: 180,
            height: "auto",
            objectFit: "contain",
            opacity: 0.95,
            filter: "drop-shadow(0 12px 30px rgba(94,234,212,0.35))",
            pointerEvents: "none",
          }}
        />
      </div>

      {/* Bottom CTA strip */}
      <div
        style={{
          position: "relative",
          margin: "0 12px 12px",
          padding: "12px 12px",
          borderRadius: 16,
          background: "rgba(255,255,255,0.94)",
          color: "#0a0a0a",
          display: "flex",
          alignItems: "center",
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span
              aria-hidden
              style={{
                width: 16,
                height: 16,
                borderRadius: 5,
                background: "#0a84ff",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M8.2 18.8 15.8 5.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M5.6 15.2h12.8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
                <path d="M15.8 18.8 12.9 13.6" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </span>
            <span style={{ fontSize: 15, fontWeight: 900, color: "#0a0a0a", lineHeight: 1 }}>App Store</span>
          </div>
          <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 6 }}>
            <img src={logoAsset.url} alt="" style={{ width: 16, height: 16, objectFit: "contain" }} />
            <span style={{ fontSize: 13, fontWeight: 800, color: "#0a0a0a", lineHeight: 1 }}>{APP_NAME}</span>
          </div>
        </div>
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: "#0a0a0a",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <img src={logoAsset.url} alt={APP_NAME} style={{ width: 38, height: 38, objectFit: "contain" }} />
        </div>
      </div>
    </div>
  );
}
