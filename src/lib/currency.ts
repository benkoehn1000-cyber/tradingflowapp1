export const CURRENCY_SYMBOL = (c?: string | null) =>
  c === "USD" ? "$" : c === "GBP" ? "£" : c === "JPY" ? "¥" : c === "CHF" ? "Fr" : "€";

/** Format a signed P&L value with the given currency symbol. */
export function formatPnl(value: number, symbol: string, digits = 2) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${symbol}${Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })}`;
}
