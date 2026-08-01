import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import de from "./locales/de.json";
import fr from "./locales/fr.json";
import es from "./locales/es.json";
import it from "./locales/it.json";
import type { Lang } from "./countries";

const STORAGE_KEY = "app.language";

function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "en";
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY) as Lang | null;
    if (saved && ["en", "de", "fr", "es", "it"].includes(saved)) return saved;
  } catch {}
  const browser = (typeof navigator !== "undefined" ? navigator.language : "en")
    .slice(0, 2)
    .toLowerCase();
  if (["de", "fr", "es", "it"].includes(browser)) return browser as Lang;
  return "en";
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      de: { translation: de },
      fr: { translation: fr },
      es: { translation: es },
      it: { translation: it },
    },
    lng: detectInitialLang(),
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    returnNull: false,
  });
}

export function setAppLanguage(lang: Lang) {
  i18n.changeLanguage(lang);
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {}
  // Best-effort: sync language to push subscription so server pushes are localized.
  import("@/lib/push")
    .then(({ updatePushPrefs }) => updatePushPrefs({ language: lang }))
    .catch(() => {});
}

export function getAppLanguage(): Lang {
  return (i18n.language?.slice(0, 2) as Lang) || "en";
}

export default i18n;
