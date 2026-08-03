/**
 * Central app / company metadata used by the legal pages.
 *
 * ⚠️ PLACEHOLDER VALUES – REPLACE BEFORE STORE SUBMISSION
 * Everything marked with "PLACEHOLDER" must be replaced with your real
 * company data (name, address, register, VAT id, responsible person).
 */

export const APP_NAME = "Trading Flow";
export const APP_VERSION = "1.0.0";
export const APP_BUILD = "100";
export const APP_WEBSITE = "https://tradingflow.store";

export const COMPANY = {
  /** PLACEHOLDER */ legalName: "Trading Flow (PLACEHOLDER – enter legal company name)",
  /** PLACEHOLDER */ representative: "PLACEHOLDER – full name of owner or managing director",
  /** PLACEHOLDER */ street: "PLACEHOLDER – street and house number",
  /** PLACEHOLDER */ city: "PLACEHOLDER – postal code and city",
  /** PLACEHOLDER */ country: "PLACEHOLDER – country",
  /** PLACEHOLDER */ register: "PLACEHOLDER – commercial register and registration number, if applicable",
  /** PLACEHOLDER */ vatId: "PLACEHOLDER – VAT identification number, if applicable",
  /** PLACEHOLDER */ phone: "PLACEHOLDER – phone number",
};

type AppLanguage = "en" | "de" | "es" | "fr" | "it";

const COMPANY_TRANSLATIONS: Record<AppLanguage, typeof COMPANY> = {
  en: COMPANY,
  de: {
    legalName: "Trading Flow (PLATZHALTER – Firmenname eintragen)",
    representative: "PLATZHALTER – Vor- und Nachname des Inhabers oder Geschäftsführers",
    street: "PLATZHALTER – Straße und Hausnummer",
    city: "PLATZHALTER – Postleitzahl und Ort",
    country: "PLATZHALTER – Land",
    register: "PLATZHALTER – Handelsregister und Registernummer, falls vorhanden",
    vatId: "PLATZHALTER – Umsatzsteuer-Identifikationsnummer, falls vorhanden",
    phone: "PLATZHALTER – Telefonnummer",
  },
  es: {
    legalName: "Trading Flow (PLACEHOLDER – indicar la razón social)",
    representative: "PLACEHOLDER – nombre completo del titular o administrador",
    street: "PLACEHOLDER – calle y número",
    city: "PLACEHOLDER – código postal y ciudad",
    country: "PLACEHOLDER – país",
    register: "PLACEHOLDER – registro mercantil y número, si corresponde",
    vatId: "PLACEHOLDER – número de identificación fiscal, si corresponde",
    phone: "PLACEHOLDER – número de teléfono",
  },
  fr: {
    legalName: "Trading Flow (PLACEHOLDER – indiquer la raison sociale)",
    representative: "PLACEHOLDER – nom complet du propriétaire ou dirigeant",
    street: "PLACEHOLDER – rue et numéro",
    city: "PLACEHOLDER – code postal et ville",
    country: "PLACEHOLDER – pays",
    register: "PLACEHOLDER – registre du commerce et numéro, le cas échéant",
    vatId: "PLACEHOLDER – numéro de TVA, le cas échéant",
    phone: "PLACEHOLDER – numéro de téléphone",
  },
  it: {
    legalName: "Trading Flow (PLACEHOLDER – inserire la ragione sociale)",
    representative: "PLACEHOLDER – nome completo del titolare o amministratore",
    street: "PLACEHOLDER – via e numero civico",
    city: "PLACEHOLDER – CAP e città",
    country: "PLACEHOLDER – paese",
    register: "PLACEHOLDER – registro imprese e numero, se applicabile",
    vatId: "PLACEHOLDER – partita IVA, se applicabile",
    phone: "PLACEHOLDER – numero di telefono",
  },
};

export function getCompanyInfo(lang: AppLanguage) {
  return COMPANY_TRANSLATIONS[lang] ?? COMPANY;
}

export const CONTACT = {
  support: "support@tradingflow.store",
  privacy: "privacy@tradingflow.store",
  legal: "legal@tradingflow.store",
};

export const LEGAL_UPDATED = "2026-08-03";

export type ThirdParty = {
  name: string;
  purpose: Record<"en" | "de" | "es" | "fr" | "it", string>;
  url: string;
};

export const THIRD_PARTIES: ThirdParty[] = [
  {
    name: "Supabase (Lovable Cloud)",
    purpose: {
      en: "Account management, authentication, database and file storage.",
      de: "Kontoverwaltung, Authentifizierung, Datenbank und Dateispeicher.",
      es: "Gestión de cuentas, autenticación, base de datos y almacenamiento.",
      fr: "Gestion des comptes, authentification, base de données et stockage.",
      it: "Gestione account, autenticazione, database e archiviazione file.",
    },
    url: "https://supabase.com/privacy",
  },
  {
    name: "Cloudflare",
    purpose: {
      en: "Hosting, content delivery and protection against abuse.",
      de: "Hosting, Auslieferung der Inhalte und Schutz vor Missbrauch.",
      es: "Alojamiento, entrega de contenido y protección contra abusos.",
      fr: "Hébergement, diffusion de contenu et protection contre les abus.",
      it: "Hosting, distribuzione dei contenuti e protezione dagli abusi.",
    },
    url: "https://www.cloudflare.com/privacypolicy/",
  },
  {
    name: "Google Sign-In",
    purpose: {
      en: "Optional login with your Google account.",
      de: "Optionale Anmeldung mit deinem Google-Konto.",
      es: "Inicio de sesión opcional con tu cuenta de Google.",
      fr: "Connexion facultative avec votre compte Google.",
      it: "Accesso facoltativo con il tuo account Google.",
    },
    url: "https://policies.google.com/privacy",
  },
  {
    name: "Apple Sign-In",
    purpose: {
      en: "Optional login with your Apple ID (email can be hidden).",
      de: "Optionale Anmeldung mit deiner Apple-ID (E-Mail kann verborgen werden).",
      es: "Inicio de sesión opcional con tu Apple ID.",
      fr: "Connexion facultative avec votre identifiant Apple.",
      it: "Accesso facoltativo con il tuo Apple ID.",
    },
    url: "https://www.apple.com/legal/privacy/",
  },
  {
    name: "Google Gemini via Lovable AI Gateway",
    purpose: {
      en: "AI analysis of uploaded chart screenshots, notes and coaching answers.",
      de: "KI-Analyse hochgeladener Chart-Screenshots, Notizen und Coaching-Antworten.",
      es: "Análisis de IA de capturas de gráficos, notas y respuestas de coaching.",
      fr: "Analyse IA des captures de graphiques, notes et réponses de coaching.",
      it: "Analisi AI di screenshot dei grafici, note e risposte di coaching.",
    },
    url: "https://ai.google.dev/gemini-api/terms",
  },
  {
    name: "Web Push (VAPID)",
    purpose: {
      en: "Delivery of push notifications you explicitly enabled.",
      de: "Zustellung von Push-Benachrichtigungen, die du aktiviert hast.",
      es: "Envío de notificaciones push que hayas activado.",
      fr: "Envoi des notifications push que vous avez activées.",
      it: "Invio delle notifiche push che hai attivato.",
    },
    url: APP_WEBSITE,
  },
  {
    name: /* PLACEHOLDER */ "Payment provider (PLACEHOLDER – Stripe / Apple / Google)",
    purpose: {
      en: "Processing of subscription payments and receipts.",
      de: "Abwicklung von Abo-Zahlungen und Belegen.",
      es: "Procesamiento de pagos de suscripción y recibos.",
      fr: "Traitement des paiements d'abonnement et des reçus.",
      it: "Gestione dei pagamenti dell'abbonamento e delle ricevute.",
    },
    url: "https://stripe.com/privacy",
  },
];

export type PermissionInfo = {
  key: "camera" | "photos" | "microphone" | "notifications" | "storage";
  reason: Record<"en" | "de" | "es" | "fr" | "it", string>;
};

/**
 * These strings must match the permission descriptions you enter in
 * Info.plist (iOS) / the Play Console data safety form (Android).
 */
export const PERMISSIONS: PermissionInfo[] = [
  {
    key: "camera",
    reason: {
      en: "Used to take a photo of your chart so a trade can be journaled and analysed.",
      de: "Wird verwendet, um ein Foto deines Charts aufzunehmen und den Trade zu journalisieren.",
      es: "Se usa para fotografiar tu gráfico y registrar la operación.",
      fr: "Utilisé pour photographier votre graphique et enregistrer le trade.",
      it: "Usato per fotografare il grafico e registrare l'operazione.",
    },
  },
  {
    key: "photos",
    reason: {
      en: "Used to select existing chart screenshots and to save shared trade cards.",
      de: "Wird verwendet, um vorhandene Chart-Screenshots auszuwählen und Trade-Karten zu speichern.",
      es: "Se usa para elegir capturas existentes y guardar tarjetas de operaciones.",
      fr: "Utilisé pour choisir des captures existantes et enregistrer les cartes de trade.",
      it: "Usato per scegliere screenshot esistenti e salvare le card dei trade.",
    },
  },
  {
    key: "microphone",
    reason: {
      en: "Used only while you record a voice note that is transcribed into your journal.",
      de: "Nur während der Aufnahme einer Sprachnotiz, die in dein Journal transkribiert wird.",
      es: "Solo mientras grabas una nota de voz que se transcribe en tu diario.",
      fr: "Uniquement pendant l'enregistrement d'une note vocale transcrite dans le journal.",
      it: "Solo mentre registri una nota vocale trascritta nel diario.",
    },
  },
  {
    key: "notifications",
    reason: {
      en: "Used to remind you about checklists, goals and community messages.",
      de: "Für Erinnerungen an Checklisten, Ziele und Community-Nachrichten.",
      es: "Para recordarte listas, objetivos y mensajes de la comunidad.",
      fr: "Pour vous rappeler les checklists, objectifs et messages de la communauté.",
      it: "Per ricordarti checklist, obiettivi e messaggi della community.",
    },
  },
  {
    key: "storage",
    reason: {
      en: "Local storage keeps your settings, language and offline data on your device.",
      de: "Lokaler Speicher sichert Einstellungen, Sprache und Offline-Daten auf deinem Gerät.",
      es: "El almacenamiento local guarda ajustes, idioma y datos sin conexión.",
      fr: "Le stockage local conserve réglages, langue et données hors ligne.",
      it: "L'archiviazione locale conserva impostazioni, lingua e dati offline.",
    },
  },
];
