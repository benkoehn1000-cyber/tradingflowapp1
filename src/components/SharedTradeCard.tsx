import { format } from "date-fns";
import { BarChart3, TrendingDown, TrendingUp } from "lucide-react";
import type { MouseEvent } from "react";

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
  stopLoss?: number | null;
};

const getTone = (pnl?: number | null) => {
  if (pnl == null || Number.isNaN(pnl)) {
    return {
      border: "rgba(148, 163, 184, 0.38)",
      glow: "rgba(148, 163, 184, 0.10)",
      cornerGlow: "rgba(59, 130, 246, 0.10)",
      soft: "rgba(255, 255, 255, 0.05)",
      text: "#e5e7eb",
      badgeBg: "rgba(148, 163, 184, 0.08)",
    };
  }

  if (pnl >= 0) {
    return {
      border: "rgba(34, 197, 94, 0.60)",
      glow: "rgba(34, 197, 94, 0.20)",
      cornerGlow: "rgba(34, 197, 94, 0.14)",
      soft: "rgba(34, 197, 94, 0.12)",
      text: "#4ade80",
      badgeBg: "rgba(34, 197, 94, 0.10)",
    };
  }

  return {
    border: "rgba(251, 113, 133, 0.56)",
    glow: "rgba(244, 63, 94, 0.16)",
    cornerGlow: "rgba(251, 113, 133, 0.10)",
    soft: "rgba(251, 113, 133, 0.12)",
    text: "#fda4af",
    badgeBg: "rgba(244, 63, 94, 0.10)",
  };
};

export function SharedTradeCard({
  asset,
  direction,
  pnl,
  tradedAt,
  imageUrl,
  width = 360,
  imageCrossOrigin,
  onImageClick,
  rr,
  strategy,
  stopLoss,
}: SharedTradeCardProps) {
  const numericPnl = pnl != null ? Number(pnl) : null;
  const positive = numericPnl != null ? numericPnl >= 0 : null;
  const tone = getTone(numericPnl);
  const dateLabel = tradedAt ? format(new Date(tradedAt), "MMM d, yyyy") : null;
  const handleImageClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onImageClick) return;
    event.preventDefault();
    event.stopPropagation();
    onImageClick(event);
  };
  const secondaryFact = strategy?.trim()
    ? { label: "Setup", value: strategy.trim(), numeric: false }
    : stopLoss != null && Number.isFinite(Number(stopLoss))
      ? { label: "SL", value: String(Number(stopLoss)), numeric: true }
      : null;

  return (
    <div
      style={{
        width,
        position: "relative",
        overflow: "hidden",
        borderRadius: 20,
        padding: "28px 20px 24px",
        background: "linear-gradient(180deg, rgba(10,10,10,0.98) 0%, rgba(12,18,28,0.98) 100%)",
        color: "#fafafa",
        fontFamily: "system-ui, -apple-system, sans-serif",
        border: `1px solid ${tone.border}`,
        boxShadow: `0 0 0 1px ${tone.soft}, 0 16px 40px rgba(0,0,0,0.40), 0 0 26px ${tone.glow}, inset 0 1px 0 rgba(255,255,255,0.05)`,
      }}
    >
      <div
        aria-hidden
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: `radial-gradient(circle at top right, ${tone.cornerGlow} 0%, transparent 38%), radial-gradient(circle at bottom left, ${tone.glow} 0%, transparent 34%)`,
        }}
      />

      <div style={{ position: "relative" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, opacity: 0.74 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            <BarChart3 size={12} /> Trade
          </span>
          {dateLabel && <span>{dateLabel}</span>}
        </div>

        <div style={{ marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.1 }}>{asset ?? "Trade"}</span>
          {direction && (() => {
            const isLong = direction === "long";
            const dirBorder = isLong ? "rgba(34, 197, 94, 0.60)" : "rgba(251, 113, 133, 0.56)";
            const dirBg = isLong ? "rgba(34, 197, 94, 0.10)" : "rgba(244, 63, 94, 0.10)";
            const dirText = isLong ? "#4ade80" : "#fda4af";
            const dirGlow = isLong ? "rgba(34, 197, 94, 0.20)" : "rgba(244, 63, 94, 0.16)";
            return (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "3px 8px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                  border: `1px solid ${dirBorder}`,
                  background: dirBg,
                  color: dirText,
                  boxShadow: `0 0 12px ${dirGlow}`,
                }}
              >
                {isLong ? "Long" : "Short"}
              </span>
            );
          })()}
        </div>

        {imageUrl && (
          <div
            onClick={handleImageClick}
            style={{
              marginTop: 14,
              cursor: onImageClick ? "zoom-in" : "default",
            }}
          >
            <img
              src={imageUrl}
              alt="Shared trade image"
              crossOrigin={imageCrossOrigin}
              style={{
                width: "100%",
                aspectRatio: "16 / 9",
                objectFit: "cover",
                borderRadius: 14,
                display: "block",
                border: "1px solid rgba(255,255,255,0.08)",
              }}
            />
          </div>
        )}

        {(rr != null || secondaryFact || numericPnl != null) && (
          <div style={{ marginTop: 16 }}>
            {(rr != null || secondaryFact) && (
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 8 }}>
            {rr != null && Number.isFinite(Number(rr)) && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.10)",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#e5e7eb",
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                <span style={{ opacity: 0.55, fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase" }}>RR</span>
                {Number(rr).toFixed(2)}
              </div>
            )}
                {secondaryFact && (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "6px 12px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.10)",
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#e5e7eb",
                  fontVariantNumeric: secondaryFact.numeric ? "tabular-nums" : undefined,
                  maxWidth: secondaryFact.numeric ? undefined : 180,
                  whiteSpace: secondaryFact.numeric ? undefined : "nowrap",
                  overflow: secondaryFact.numeric ? undefined : "hidden",
                  textOverflow: secondaryFact.numeric ? undefined : "ellipsis",
                }}
              >
                <span style={{ opacity: 0.55, fontSize: 10, letterSpacing: 0.5, textTransform: "uppercase" }}>{secondaryFact.label}</span>
                {secondaryFact.value}
              </div>
            )}
              </div>
            )}
            {numericPnl != null && (
              <div
                style={{
                  marginTop: rr != null || secondaryFact ? 14 : 0,
                  display: "flex",
                  justifyContent: "center",
                }}
              >
                <div
                  style={{
                    minWidth: 172,
                    padding: "14px 20px 16px",
                    borderRadius: 18,
                    background: "linear-gradient(180deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.015) 100%)",
                    border: `1px solid ${tone.border}`,
                    boxShadow: `0 0 0 1px ${tone.soft}, 0 12px 28px rgba(0,0,0,0.24)`,
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: 1.1, textTransform: "uppercase", opacity: 0.58 }}>
                    P&amp;L
                  </div>
                  <div style={{ marginTop: 8, display: "inline-flex", alignItems: "center", gap: 8 }}>
                    {positive ? <TrendingUp size={19} color={tone.text} /> : <TrendingDown size={19} color={tone.text} />}
                    <span style={{ fontSize: 27, fontWeight: 800, lineHeight: 1, fontVariantNumeric: "tabular-nums", color: tone.text }}>
                      {positive ? "+" : ""}{numericPnl.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}