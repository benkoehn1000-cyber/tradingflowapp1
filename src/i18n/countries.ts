export type Lang = "en" | "de" | "fr" | "es" | "it";

export const SUPPORTED_LANGUAGES: { code: Lang; label: string; flag: string }[] = [
  { code: "en", label: "English", flag: "🇬🇧" },
  { code: "de", label: "Deutsch", flag: "🇩🇪" },
  { code: "fr", label: "Français", flag: "🇫🇷" },
  { code: "es", label: "Español", flag: "🇪🇸" },
  { code: "it", label: "Italiano", flag: "🇮🇹" },
];

export type Country = { code: string; name: string; flag: string; lang: Lang };

// Curated list - common countries. Lang derived from primary language.
export const COUNTRIES: Country[] = [
  { code: "US", name: "United States", flag: "🇺🇸", lang: "en" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", lang: "en" },
  { code: "DE", name: "Germany", flag: "🇩🇪", lang: "de" },
  { code: "AT", name: "Austria", flag: "🇦🇹", lang: "de" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭", lang: "de" },
  { code: "FR", name: "France", flag: "🇫🇷", lang: "fr" },
  { code: "BE", name: "Belgium", flag: "🇧🇪", lang: "fr" },
  { code: "LU", name: "Luxembourg", flag: "🇱🇺", lang: "fr" },
  { code: "ES", name: "Spain", flag: "🇪🇸", lang: "es" },
  { code: "MX", name: "Mexico", flag: "🇲🇽", lang: "es" },
  { code: "AR", name: "Argentina", flag: "🇦🇷", lang: "es" },
  { code: "CO", name: "Colombia", flag: "🇨🇴", lang: "es" },
  { code: "CL", name: "Chile", flag: "🇨🇱", lang: "es" },
  { code: "PE", name: "Peru", flag: "🇵🇪", lang: "es" },
  { code: "IT", name: "Italy", flag: "🇮🇹", lang: "it" },
  { code: "CA", name: "Canada", flag: "🇨🇦", lang: "en" },
  { code: "AU", name: "Australia", flag: "🇦🇺", lang: "en" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿", lang: "en" },
  { code: "IE", name: "Ireland", flag: "🇮🇪", lang: "en" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱", lang: "en" },
  { code: "PT", name: "Portugal", flag: "🇵🇹", lang: "en" },
  { code: "BR", name: "Brazil", flag: "🇧🇷", lang: "en" },
  { code: "SE", name: "Sweden", flag: "🇸🇪", lang: "en" },
  { code: "NO", name: "Norway", flag: "🇳🇴", lang: "en" },
  { code: "DK", name: "Denmark", flag: "🇩🇰", lang: "en" },
  { code: "FI", name: "Finland", flag: "🇫🇮", lang: "en" },
  { code: "PL", name: "Poland", flag: "🇵🇱", lang: "en" },
  { code: "JP", name: "Japan", flag: "🇯🇵", lang: "en" },
  { code: "SG", name: "Singapore", flag: "🇸🇬", lang: "en" },
  { code: "AE", name: "UAE", flag: "🇦🇪", lang: "en" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦", lang: "en" },
  { code: "IN", name: "India", flag: "🇮🇳", lang: "en" },
  { code: "OTHER", name: "Other", flag: "🌍", lang: "en" },
];

export function langForCountry(code: string | null | undefined): Lang {
  if (!code) return "en";
  return COUNTRIES.find((c) => c.code === code)?.lang ?? "en";
}
