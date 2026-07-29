import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Remove words that end with an ellipsis (e.g. "S&P...") from a string. */
export function removeTruncatedWords(text: string | null | undefined): string {
  if (!text) return "";
  return text
    .split(/\s+/)
    .filter((word) => !word.endsWith("..."))
    .join(" ")
    .trim();
}
