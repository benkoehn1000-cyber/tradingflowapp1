/**
 * Central app / company metadata used by the legal pages.
 *
 * Everything wrapped in todo() is information the app owner still has to
 * provide. It is rendered as a yellow "action required" box in the UI so
 * nothing fake (company name, address, email) is ever shown to users.
 */

export const TODO_MARK = "\u27E6TODO\u27E7";
export const todo = (instruction: string) => `${TODO_MARK}${instruction}`;
export const isTodo = (value: string) => value.includes(TODO_MARK);
export const todoText = (value: string) => value.split(TODO_MARK).join("").trim();

export const APP_NAME = "Trading Flow";
export const APP_VERSION = "1.0.0";
export const APP_BUILD = "100";
export const APP_WEBSITE = "https://tradingflow.store";

export const COMPANY = {
  legalName: todo("Add: legal company or sole-trader name (as registered)"),
  representative: todo("Add: full name of the owner / managing director"),
  street: todo("Add: street and house number"),
  city: todo("Add: postal code and city"),
  country: todo("Add: country"),
  register: todo("Add: commercial register + number (or delete if you are not registered)"),
  vatId: todo("Add: VAT ID (or delete if you do not have one)"),
  phone: todo("Add: phone number reachable for support"),
};

type AppLanguage = "en" | "de" | "es" | "fr" | "it";

const COMPANY_TRANSLATIONS: Record<AppLanguage, typeof COMPANY> = {
  en: COMPANY,
  de: {
    legalName: todo("Ergänzen: rechtlicher Firmen- bzw. Inhabername (wie angemeldet)"),
    representative: todo("Ergänzen: Vor- und Nachname des Inhabers/Geschäftsführers"),
    street: todo("Ergänzen: Straße und Hausnummer"),
    city: todo("Ergänzen: Postleitzahl und Ort"),
    country: todo("Ergänzen: Land"),
    register: todo("Ergänzen: Handelsregister + Nummer (oder löschen, falls nicht eingetragen)"),
    vatId: todo("Ergänzen: Umsatzsteuer-ID (oder löschen, falls nicht vorhanden)"),
    phone: todo("Ergänzen: Telefonnummer für Rückfragen"),
  },
  es: {
    legalName: todo("Añadir: razón social o nombre del titular"),
    representative: todo("Añadir: nombre completo del titular o administrador"),
    street: todo("Añadir: calle y número"),
    city: todo("Añadir: código postal y ciudad"),
    country: todo("Añadir: país"),
    register: todo("Añadir: registro mercantil y número (o eliminar si no aplica)"),
    vatId: todo("Añadir: NIF/CIF (o eliminar si no aplica)"),
    phone: todo("Añadir: número de teléfono de contacto"),
  },
  fr: {
    legalName: todo("À compléter : raison sociale ou nom du propriétaire"),
    representative: todo("À compléter : nom complet du propriétaire ou dirigeant"),
    street: todo("À compléter : rue et numéro"),
    city: todo("À compléter : code postal et ville"),
    country: todo("À compléter : pays"),
    register: todo("À compléter : registre du commerce et numéro (ou supprimer)"),
    vatId: todo("À compléter : numéro de TVA (ou supprimer)"),
    phone: todo("À compléter : numéro de téléphone de contact"),
  },
  it: {
    legalName: todo("Da inserire: ragione sociale o nome del titolare"),
    representative: todo("Da inserire: nome completo del titolare o amministratore"),
    street: todo("Da inserire: via e numero civico"),
    city: todo("Da inserire: CAP e città"),
    country: todo("Da inserire: paese"),
    register: todo("Da inserire: registro imprese e numero (o eliminare)"),
    vatId: todo("Da inserire: partita IVA (o eliminare)"),
    phone: todo("Da inserire: numero di telefono di contatto"),
  },
};

export function getCompanyInfo(lang: AppLanguage) {
  return COMPANY_TRANSLATIONS[lang] ?? COMPANY;
}

export const CONTACT = {
  support: todo("Add: support email address you actually own"),
  privacy: todo("Add: privacy contact email address you actually own"),
  legal: todo("Add: legal contact email address you actually own"),
};

const CONTACT_TRANSLATIONS: Record<AppLanguage, typeof CONTACT> = {
  en: CONTACT,
  de: {
    support: todo("Ergänzen: Support-E-Mail-Adresse, die du wirklich besitzt"),
    privacy: todo("Ergänzen: Datenschutz-E-Mail-Adresse, die du wirklich besitzt"),
    legal: todo("Ergänzen: rechtliche Kontakt-E-Mail-Adresse, die du wirklich besitzt"),
  },
  es: {
    support: todo("Añadir: correo de soporte que realmente tengas"),
    privacy: todo("Añadir: correo de privacidad que realmente tengas"),
    legal: todo("Añadir: correo legal que realmente tengas"),
  },
  fr: {
    support: todo("À compléter : e-mail de support que vous possédez réellement"),
    privacy: todo("À compléter : e-mail vie privée que vous possédez réellement"),
    legal: todo("À compléter : e-mail juridique que vous possédez réellement"),
  },
  it: {
    support: todo("Da inserire: email di supporto realmente in tuo possesso"),
    privacy: todo("Da inserire: email privacy realmente in tuo possesso"),
    legal: todo("Da inserire: email legale realmente in tuo possesso"),
  },
};

export function getContactInfo(lang: AppLanguage) {
  return CONTACT_TRANSLATIONS[lang] ?? CONTACT;
}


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
