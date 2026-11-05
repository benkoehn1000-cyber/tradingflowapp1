import {
  CONTACT,
  COMPANY,
  APP_NAME,
  LEGAL_UPDATED,
  getCompanyInfo,
  getContactInfo,
  TODO_MARK,
} from "./app-info";

export type Lang = "en" | "de" | "es" | "fr" | "it";
export type LegalSection = { h: string; b: string[] };
export type LegalDocContent = { title: string; intro: string; sections: LegalSection[] };

const P = TODO_MARK;

/* ------------------------------------------------------------------ */
/* PRIVACY POLICY                                                      */
/* ------------------------------------------------------------------ */

const privacy: Record<Lang, LegalDocContent> = {
  en: {
    title: "Privacy Policy",
    intro: `This policy explains which personal data ${APP_NAME} processes, why, and which rights you have. ${P}this text is a template and must be reviewed by a lawyer before publication.`,
    sections: [
      {
        h: "1. Controller",
        b: [
          `${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}.`,
          `Privacy contact: ${CONTACT.privacy}`,
        ],
      },
      {
        h: "2. Data we process",
        b: [
          "Account data: email address, username, display name, profile picture, language and login method.",
          "Content you create: trades, chart screenshots, notes, voice notes and their transcripts, goals, checklists, community messages.",
          "Subscription data: plan, start and expiry date, creator code, payment status (payment card data is handled by the payment provider only).",
          "Technical data: device and browser type, IP address, timestamps, crash and error information.",
        ],
      },
      {
        h: "3. Purposes and legal bases",
        b: [
          "Providing the app and your account – performance of a contract (Art. 6(1)(b) GDPR).",
          "AI analysis of charts, notes and coaching answers – performance of a contract, triggered only by your own action.",
          "Security, abuse prevention and error diagnosis – legitimate interest (Art. 6(1)(f) GDPR).",
          "Optional analytics, personalisation and marketing – only with your consent (Art. 6(1)(a) GDPR), revocable at any time in Settings → Privacy.",
        ],
      },
      {
        h: "4. AI processing",
        b: [
          "When you analyse a chart, note or coaching question, the relevant content is sent to our AI provider for processing and returned as a result.",
          "We do not use your content to train foundation models.",
          "AI output is generated automatically, can be wrong and is not financial advice.",
        ],
      },
      {
        h: "5. Recipients and third parties",
        b: [
          "We use processors for hosting, database, authentication, AI analysis, push delivery and payments. A complete list is available in the app under Legal → Third-party services.",
          "Data may be processed outside the EU/EEA on the basis of EU Standard Contractual Clauses.",
        ],
      },
      {
        h: "6. Storage period",
        b: [
          "Account and content data are stored until you delete the respective entry or your account.",
          "After account deletion your data is removed without undue delay, except where statutory retention duties (e.g. invoices) apply.",
        ],
      },
      {
        h: "7. Your rights",
        b: [
          "Access, rectification, erasure, restriction, data portability and objection.",
          "You can export your data and delete your account directly in the app under Settings → Privacy and Settings → Session.",
          "You may lodge a complaint with a supervisory authority.",
        ],
      },
      {
        h: "8. Local storage and cookies",
        b: [
          "We store technically necessary information (session, language, preferences) on your device.",
          "No advertising or tracking cookies are set without your consent.",
        ],
      },
      {
        h: "9. Children",
        b: ["The app is not directed at children under 16 years of age."],
      },
      {
        h: "10. Changes",
        b: [`Last updated: ${LEGAL_UPDATED}. We will inform you about material changes inside the app.`],
      },
    ],
  },
  de: {
    title: "Datenschutzerklärung",
    intro: `Diese Erklärung beschreibt, welche personenbezogenen Daten ${APP_NAME} verarbeitet, warum und welche Rechte du hast. ${P}Dieser Text ist eine Vorlage und muss vor Veröffentlichung rechtlich geprüft werden.`,
    sections: [
      {
        h: "1. Verantwortlicher",
        b: [
          `${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}.`,
          `Datenschutzkontakt: ${CONTACT.privacy}`,
        ],
      },
      {
        h: "2. Welche Daten wir verarbeiten",
        b: [
          "Kontodaten: E-Mail-Adresse, Benutzername, Anzeigename, Profilbild, Sprache und Anmeldemethode.",
          "Von dir erstellte Inhalte: Trades, Chart-Screenshots, Notizen, Sprachnotizen und deren Transkripte, Ziele, Checklisten, Community-Nachrichten.",
          "Abodaten: Tarif, Start- und Ablaufdatum, Creator-Code, Zahlungsstatus (Kartendaten verarbeitet ausschließlich der Zahlungsdienstleister).",
          "Technische Daten: Geräte- und Browsertyp, IP-Adresse, Zeitstempel, Fehler- und Absturzinformationen.",
        ],
      },
      {
        h: "3. Zwecke und Rechtsgrundlagen",
        b: [
          "Bereitstellung der App und deines Kontos – Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO).",
          "KI-Analyse von Charts, Notizen und Coaching-Antworten – Vertragserfüllung, ausgelöst allein durch dein Handeln.",
          "Sicherheit, Missbrauchsprävention und Fehlerdiagnose – berechtigtes Interesse (Art. 6 Abs. 1 lit. f DSGVO).",
          "Optionale Analyse, Personalisierung und Marketing – nur mit deiner Einwilligung (Art. 6 Abs. 1 lit. a DSGVO), jederzeit widerrufbar unter Einstellungen → Datenschutz.",
        ],
      },
      {
        h: "4. KI-Verarbeitung",
        b: [
          "Wenn du einen Chart, eine Notiz oder eine Coaching-Frage analysierst, werden die betreffenden Inhalte zur Verarbeitung an unseren KI-Anbieter übermittelt und als Ergebnis zurückgegeben.",
          "Deine Inhalte werden nicht zum Training von Basismodellen verwendet.",
          "KI-Ergebnisse werden automatisiert erzeugt, können falsch sein und stellen keine Finanzberatung dar.",
        ],
      },
      {
        h: "5. Empfänger und Drittanbieter",
        b: [
          "Wir setzen Auftragsverarbeiter für Hosting, Datenbank, Authentifizierung, KI-Analyse, Push-Zustellung und Zahlungen ein. Eine vollständige Liste findest du in der App unter Rechtliches → Drittanbieter.",
          "Eine Verarbeitung außerhalb der EU/EWR erfolgt auf Basis der EU-Standardvertragsklauseln.",
        ],
      },
      {
        h: "6. Speicherdauer",
        b: [
          "Konto- und Inhaltsdaten werden gespeichert, bis du den jeweiligen Eintrag oder dein Konto löschst.",
          "Nach der Kontolöschung werden deine Daten unverzüglich entfernt, soweit keine gesetzlichen Aufbewahrungspflichten (z. B. Rechnungen) bestehen.",
        ],
      },
      {
        h: "7. Deine Rechte",
        b: [
          "Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch.",
          "Du kannst deine Daten direkt in der App exportieren und dein Konto löschen: Einstellungen → Datenschutz bzw. Einstellungen → Sitzung.",
          "Du kannst dich bei einer Aufsichtsbehörde beschweren.",
        ],
      },
      {
        h: "8. Lokaler Speicher und Cookies",
        b: [
          "Wir speichern technisch notwendige Informationen (Sitzung, Sprache, Einstellungen) auf deinem Gerät.",
          "Ohne deine Einwilligung werden keine Werbe- oder Tracking-Cookies gesetzt.",
        ],
      },
      { h: "9. Kinder", b: ["Die App richtet sich nicht an Kinder unter 16 Jahren."] },
      {
        h: "10. Änderungen",
        b: [`Stand: ${LEGAL_UPDATED}. Über wesentliche Änderungen informieren wir dich in der App.`],
      },
    ],
  },
  es: {
    title: "Política de privacidad",
    intro: `Esta política explica qué datos personales trata ${APP_NAME}, con qué fines y qué derechos tienes. ${P}es una plantilla y debe revisarse legalmente antes de publicarse.`,
    sections: [
      {
        h: "1. Responsable",
        b: [
          `${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}.`,
          `Contacto de privacidad: ${CONTACT.privacy}`,
        ],
      },
      {
        h: "2. Datos que tratamos",
        b: [
          "Datos de cuenta: correo, nombre de usuario, nombre visible, foto de perfil, idioma y método de acceso.",
          "Contenido que creas: operaciones, capturas de gráficos, notas, notas de voz y sus transcripciones, objetivos, listas y mensajes de la comunidad.",
          "Datos de suscripción: plan, fechas de inicio y vencimiento, código de creador y estado de pago (los datos de tarjeta los trata solo el proveedor de pagos).",
          "Datos técnicos: dispositivo y navegador, dirección IP, marcas de tiempo e información de errores.",
        ],
      },
      {
        h: "3. Finalidades y bases jurídicas",
        b: [
          "Prestación de la app y de tu cuenta: ejecución del contrato (art. 6.1.b RGPD).",
          "Análisis con IA de gráficos, notas y coaching: ejecución del contrato, iniciado solo por ti.",
          "Seguridad, prevención de abusos y diagnóstico: interés legítimo (art. 6.1.f RGPD).",
          "Analítica, personalización y marketing opcionales: solo con tu consentimiento (art. 6.1.a RGPD), revocable en Ajustes → Privacidad.",
        ],
      },
      {
        h: "4. Tratamiento con IA",
        b: [
          "Al analizar un gráfico, una nota o una pregunta de coaching, ese contenido se envía a nuestro proveedor de IA y se devuelve el resultado.",
          "Tu contenido no se usa para entrenar modelos base.",
          "Los resultados de IA son automáticos, pueden ser erróneos y no son asesoramiento financiero.",
        ],
      },
      {
        h: "5. Destinatarios y terceros",
        b: [
          "Usamos encargados para alojamiento, base de datos, autenticación, IA, notificaciones y pagos. Lista completa en Legal → Servicios de terceros.",
          "Las transferencias fuera del EEE se basan en cláusulas contractuales tipo de la UE.",
        ],
      },
      {
        h: "6. Conservación",
        b: [
          "Conservamos los datos hasta que elimines el contenido o tu cuenta.",
          "Tras eliminar la cuenta, los datos se borran sin demora salvo obligaciones legales de conservación.",
        ],
      },
      {
        h: "7. Tus derechos",
        b: [
          "Acceso, rectificación, supresión, limitación, portabilidad y oposición.",
          "Puedes exportar tus datos y eliminar tu cuenta en Ajustes → Privacidad y Ajustes → Sesión.",
          "Puedes reclamar ante una autoridad de control.",
        ],
      },
      {
        h: "8. Almacenamiento local y cookies",
        b: [
          "Guardamos información técnicamente necesaria (sesión, idioma, preferencias) en tu dispositivo.",
          "No usamos cookies publicitarias ni de seguimiento sin tu consentimiento.",
        ],
      },
      { h: "9. Menores", b: ["La app no está dirigida a menores de 16 años."] },
      {
        h: "10. Cambios",
        b: [`Última actualización: ${LEGAL_UPDATED}. Informaremos de cambios relevantes en la app.`],
      },
    ],
  },
  fr: {
    title: "Politique de confidentialité",
    intro: `Cette politique explique quelles données personnelles ${APP_NAME} traite, pourquoi, et quels sont vos droits. ${P}ce texte est un modèle et doit être validé juridiquement avant publication.`,
    sections: [
      {
        h: "1. Responsable du traitement",
        b: [
          `${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}.`,
          `Contact vie privée : ${CONTACT.privacy}`,
        ],
      },
      {
        h: "2. Données traitées",
        b: [
          "Données de compte : e-mail, nom d'utilisateur, nom affiché, photo de profil, langue et méthode de connexion.",
          "Contenus créés : trades, captures de graphiques, notes, notes vocales et transcriptions, objectifs, checklists, messages communautaires.",
          "Données d'abonnement : formule, dates de début et d'expiration, code créateur, statut de paiement (les données de carte sont traitées uniquement par le prestataire de paiement).",
          "Données techniques : appareil et navigateur, adresse IP, horodatages, informations d'erreur.",
        ],
      },
      {
        h: "3. Finalités et bases légales",
        b: [
          "Fourniture de l'application et du compte – exécution du contrat (art. 6.1.b RGPD).",
          "Analyse IA des graphiques, notes et coaching – exécution du contrat, déclenchée par vous seul.",
          "Sécurité, prévention des abus et diagnostic – intérêt légitime (art. 6.1.f RGPD).",
          "Analyse, personnalisation et marketing facultatifs – uniquement avec votre consentement (art. 6.1.a RGPD), révocable dans Réglages → Confidentialité.",
        ],
      },
      {
        h: "4. Traitement par IA",
        b: [
          "Lorsque vous analysez un graphique, une note ou une question de coaching, ce contenu est transmis à notre prestataire IA puis le résultat vous est renvoyé.",
          "Vos contenus ne servent pas à entraîner des modèles de base.",
          "Les résultats IA sont automatisés, peuvent être erronés et ne constituent pas un conseil financier.",
        ],
      },
      {
        h: "5. Destinataires et tiers",
        b: [
          "Nous recourons à des sous-traitants pour l'hébergement, la base de données, l'authentification, l'IA, les notifications et les paiements. Liste complète dans Mentions légales → Services tiers.",
          "Les transferts hors EEE reposent sur les clauses contractuelles types de l'UE.",
        ],
      },
      {
        h: "6. Durée de conservation",
        b: [
          "Les données sont conservées jusqu'à la suppression du contenu ou du compte.",
          "Après suppression du compte, les données sont effacées sans délai, sauf obligations légales de conservation.",
        ],
      },
      {
        h: "7. Vos droits",
        b: [
          "Accès, rectification, effacement, limitation, portabilité et opposition.",
          "Vous pouvez exporter vos données et supprimer votre compte dans Réglages → Confidentialité et Réglages → Session.",
          "Vous pouvez introduire une réclamation auprès d'une autorité de contrôle.",
        ],
      },
      {
        h: "8. Stockage local et cookies",
        b: [
          "Nous stockons des informations techniquement nécessaires (session, langue, préférences) sur votre appareil.",
          "Aucun cookie publicitaire ou de suivi sans votre consentement.",
        ],
      },
      { h: "9. Enfants", b: ["L'application ne s'adresse pas aux enfants de moins de 16 ans."] },
      {
        h: "10. Modifications",
        b: [`Dernière mise à jour : ${LEGAL_UPDATED}. Les changements importants seront signalés dans l'application.`],
      },
    ],
  },
  it: {
    title: "Informativa sulla privacy",
    intro: `Questa informativa spiega quali dati personali ${APP_NAME} tratta, perché e quali diritti hai. ${P}è un modello e va verificato legalmente prima della pubblicazione.`,
    sections: [
      {
        h: "1. Titolare del trattamento",
        b: [
          `${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}.`,
          `Contatto privacy: ${CONTACT.privacy}`,
        ],
      },
      {
        h: "2. Dati trattati",
        b: [
          "Dati dell'account: e-mail, nome utente, nome visualizzato, immagine profilo, lingua e metodo di accesso.",
          "Contenuti creati: operazioni, screenshot dei grafici, note, note vocali e trascrizioni, obiettivi, checklist, messaggi della community.",
          "Dati di abbonamento: piano, date di inizio e scadenza, codice creator, stato del pagamento (i dati della carta sono trattati solo dal provider di pagamento).",
          "Dati tecnici: dispositivo e browser, indirizzo IP, orari, informazioni sugli errori.",
        ],
      },
      {
        h: "3. Finalità e basi giuridiche",
        b: [
          "Fornitura dell'app e dell'account – esecuzione del contratto (art. 6.1.b GDPR).",
          "Analisi AI di grafici, note e coaching – esecuzione del contratto, avviata solo da te.",
          "Sicurezza, prevenzione degli abusi e diagnostica – legittimo interesse (art. 6.1.f GDPR).",
          "Analisi, personalizzazione e marketing facoltativi – solo con il tuo consenso (art. 6.1.a GDPR), revocabile in Impostazioni → Privacy.",
        ],
      },
      {
        h: "4. Trattamento tramite AI",
        b: [
          "Quando analizzi un grafico, una nota o una domanda di coaching, il contenuto viene inviato al nostro fornitore AI e il risultato ti viene restituito.",
          "I tuoi contenuti non vengono usati per addestrare modelli di base.",
          "I risultati AI sono automatici, possono essere errati e non costituiscono consulenza finanziaria.",
        ],
      },
      {
        h: "5. Destinatari e terze parti",
        b: [
          "Utilizziamo responsabili per hosting, database, autenticazione, AI, notifiche e pagamenti. Elenco completo in Note legali → Servizi di terze parti.",
          "I trasferimenti extra-SEE avvengono sulla base delle clausole contrattuali standard UE.",
        ],
      },
      {
        h: "6. Conservazione",
        b: [
          "I dati sono conservati finché non elimini il contenuto o l'account.",
          "Dopo l'eliminazione dell'account i dati vengono rimossi senza indugio, salvo obblighi di legge.",
        ],
      },
      {
        h: "7. I tuoi diritti",
        b: [
          "Accesso, rettifica, cancellazione, limitazione, portabilità e opposizione.",
          "Puoi esportare i dati ed eliminare l'account in Impostazioni → Privacy e Impostazioni → Sessione.",
          "Puoi presentare reclamo a un'autorità di controllo.",
        ],
      },
      {
        h: "8. Archiviazione locale e cookie",
        b: [
          "Conserviamo informazioni tecnicamente necessarie (sessione, lingua, preferenze) sul tuo dispositivo.",
          "Nessun cookie pubblicitario o di tracciamento senza il tuo consenso.",
        ],
      },
      { h: "9. Minori", b: ["L'app non è rivolta a minori di 16 anni."] },
      {
        h: "10. Modifiche",
        b: [`Ultimo aggiornamento: ${LEGAL_UPDATED}. Comunicheremo le modifiche rilevanti nell'app.`],
      },
    ],
  },
};

/* ------------------------------------------------------------------ */
/* TERMS OF SERVICE                                                    */
/* ------------------------------------------------------------------ */

const terms: Record<Lang, LegalDocContent> = {
  en: {
    title: "Terms of Service",
    intro: `${P}template text – have it reviewed by a lawyer. By using ${APP_NAME} you agree to these terms.`,
    sections: [
      { h: "1. Provider", b: [`${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}. Contact: ${CONTACT.legal}`] },
      {
        h: "2. Service",
        b: [
          `${APP_NAME} is a trading journal with statistics, goals, checklists, community features and AI-assisted analysis.`,
          "We may change, extend or discontinue features; material changes will be announced in the app.",
        ],
      },
      {
        h: "3. Account",
        b: [
          "You must be at least 16 years old and provide accurate information.",
          "You are responsible for keeping your credentials secure and for all activity in your account.",
        ],
      },
      {
        h: "4. Subscriptions and payment",
        b: [
          "Pro is offered as a monthly ($14.99) or yearly ($149.99) subscription. Prices include applicable taxes.",
          "Subscriptions renew automatically for the same period unless cancelled before the end of the current period.",
          "Purchases made through the App Store or Google Play are managed and cancelled in your Apple/Google account settings.",
          "EU consumers have a 14-day right of withdrawal; by starting the digital service immediately you agree the service begins before the period ends.",
        ],
      },
      {
        h: "5. No financial advice",
        b: [
          "All content, statistics and AI output are for information and self-reflection only.",
          "They are not investment advice, no recommendation to buy or sell, and no guarantee of results. Trading involves substantial risk of loss.",
        ],
      },
      {
        h: "6. Your content",
        b: [
          "You keep all rights to the content you upload. You grant us the limited right to store and process it in order to run the service.",
          "You must not upload unlawful, infringing, hateful or misleading content, and you must not misuse community features.",
        ],
      },
      {
        h: "7. Acceptable use",
        b: [
          "No reverse engineering, automated scraping, abuse of the AI features or attempts to bypass paid features.",
          "We may suspend accounts that violate these terms.",
        ],
      },
      {
        h: "8. Liability",
        b: [
          "We are liable without limitation for intent and gross negligence and under mandatory statutory liability.",
          "For slight negligence we are liable only for breach of essential contractual obligations and limited to foreseeable damage.",
        ],
      },
      {
        h: "9. Termination",
        b: ["You can delete your account at any time in the app. We may terminate with reasonable notice for good cause."],
      },
      {
        h: "10. Final provisions",
        b: [
          `Governing law: ${P}insert applicable law/jurisdiction.`,
          `Last updated: ${LEGAL_UPDATED}.`,
        ],
      },
    ],
  },
  de: {
    title: "Nutzungsbedingungen",
    intro: `${P}Vorlagentext – bitte rechtlich prüfen lassen. Mit der Nutzung von ${APP_NAME} stimmst du diesen Bedingungen zu.`,
    sections: [
      { h: "1. Anbieter", b: [`${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}. Kontakt: ${CONTACT.legal}`] },
      {
        h: "2. Leistung",
        b: [
          `${APP_NAME} ist ein Trading-Journal mit Statistiken, Zielen, Checklisten, Community-Funktionen und KI-gestützter Analyse.`,
          "Funktionen können geändert, erweitert oder eingestellt werden; wesentliche Änderungen kündigen wir in der App an.",
        ],
      },
      {
        h: "3. Konto",
        b: [
          "Du musst mindestens 16 Jahre alt sein und wahrheitsgemäße Angaben machen.",
          "Du bist für die Sicherheit deiner Zugangsdaten und alle Aktivitäten in deinem Konto verantwortlich.",
        ],
      },
      {
        h: "4. Abonnements und Zahlung",
        b: [
          "Pro wird als Monatsabo (14,99 $) oder Jahresabo (149,99 $) angeboten. Preise inkl. anwendbarer Steuern.",
          "Abos verlängern sich automatisch um denselben Zeitraum, sofern nicht vor Ende der laufenden Periode gekündigt wird.",
          "Käufe über den App Store oder Google Play werden in den Einstellungen deines Apple-/Google-Kontos verwaltet und gekündigt.",
          "Verbraucher in der EU haben ein 14-tägiges Widerrufsrecht; mit sofortigem Start der digitalen Leistung stimmst du zu, dass die Ausführung vor Fristende beginnt.",
        ],
      },
      {
        h: "5. Keine Finanzberatung",
        b: [
          "Alle Inhalte, Statistiken und KI-Ausgaben dienen ausschließlich der Information und Selbstreflexion.",
          "Sie sind keine Anlageberatung, keine Kauf- oder Verkaufsempfehlung und keine Garantie für Ergebnisse. Trading birgt erhebliche Verlustrisiken.",
        ],
      },
      {
        h: "6. Deine Inhalte",
        b: [
          "Du behältst alle Rechte an deinen Inhalten. Du räumst uns das eingeschränkte Recht ein, sie zum Betrieb des Dienstes zu speichern und zu verarbeiten.",
          "Rechtswidrige, rechteverletzende, hetzerische oder irreführende Inhalte sind untersagt; Community-Funktionen dürfen nicht missbraucht werden.",
        ],
      },
      {
        h: "7. Zulässige Nutzung",
        b: [
          "Kein Reverse Engineering, kein automatisiertes Auslesen, kein Missbrauch der KI-Funktionen und keine Umgehung kostenpflichtiger Funktionen.",
          "Bei Verstößen können wir Konten sperren.",
        ],
      },
      {
        h: "8. Haftung",
        b: [
          "Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit sowie nach zwingenden gesetzlichen Vorschriften.",
          "Bei leichter Fahrlässigkeit haften wir nur bei Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren Schaden.",
        ],
      },
      {
        h: "9. Beendigung",
        b: ["Du kannst dein Konto jederzeit in der App löschen. Wir können aus wichtigem Grund mit angemessener Frist kündigen."],
      },
      {
        h: "10. Schlussbestimmungen",
        b: [`Anwendbares Recht: ${P}Recht/Gerichtsstand eintragen.`, `Stand: ${LEGAL_UPDATED}.`],
      },
    ],
  },
  es: {
    title: "Términos de servicio",
    intro: `${P}texto de plantilla – revísalo legalmente. Al usar ${APP_NAME} aceptas estos términos.`,
    sections: [
      { h: "1. Proveedor", b: [`${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}. Contacto: ${CONTACT.legal}`] },
      {
        h: "2. Servicio",
        b: [
          `${APP_NAME} es un diario de trading con estadísticas, objetivos, listas, funciones de comunidad y análisis con IA.`,
          "Podemos cambiar, ampliar o retirar funciones; los cambios relevantes se anuncian en la app.",
        ],
      },
      {
        h: "3. Cuenta",
        b: [
          "Debes tener al menos 16 años y facilitar información veraz.",
          "Eres responsable de tus credenciales y de la actividad de tu cuenta.",
        ],
      },
      {
        h: "4. Suscripciones y pago",
        b: [
          "Pro se ofrece mensual (14,99 $) o anual (149,99 $), impuestos incluidos cuando corresponda.",
          "Las suscripciones se renuevan automáticamente salvo cancelación antes del fin del periodo.",
          "Las compras hechas en App Store o Google Play se gestionan y cancelan en tu cuenta de Apple/Google.",
          "Los consumidores de la UE tienen 14 días de desistimiento; al iniciar el servicio digital de inmediato aceptas que la ejecución comience antes.",
        ],
      },
      {
        h: "5. Sin asesoramiento financiero",
        b: [
          "Los contenidos, estadísticas y resultados de IA son solo informativos.",
          "No son asesoramiento de inversión ni garantía de resultados. Operar conlleva un riesgo elevado de pérdida.",
        ],
      },
      {
        h: "6. Tus contenidos",
        b: [
          "Conservas los derechos sobre tus contenidos y nos concedes el derecho limitado de almacenarlos y procesarlos para prestar el servicio.",
          "Prohibido subir contenido ilícito, infractor, odioso o engañoso.",
        ],
      },
      {
        h: "7. Uso aceptable",
        b: [
          "Sin ingeniería inversa, extracción automatizada, abuso de la IA ni elusión de funciones de pago.",
          "Podemos suspender cuentas que incumplan.",
        ],
      },
      {
        h: "8. Responsabilidad",
        b: [
          "Respondemos sin límite por dolo y culpa grave y según la ley imperativa.",
          "Por culpa leve solo respondemos por incumplimiento de obligaciones esenciales y hasta el daño previsible.",
        ],
      },
      { h: "9. Terminación", b: ["Puedes eliminar tu cuenta en cualquier momento en la app."] },
      { h: "10. Disposiciones finales", b: [`Ley aplicable: ${P}.`, `Última actualización: ${LEGAL_UPDATED}.`] },
    ],
  },
  fr: {
    title: "Conditions d'utilisation",
    intro: `${P}texte modèle – à faire valider juridiquement. En utilisant ${APP_NAME}, vous acceptez ces conditions.`,
    sections: [
      { h: "1. Fournisseur", b: [`${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}. Contact : ${CONTACT.legal}`] },
      {
        h: "2. Service",
        b: [
          `${APP_NAME} est un journal de trading avec statistiques, objectifs, checklists, fonctions communautaires et analyse IA.`,
          "Les fonctionnalités peuvent évoluer ; les changements importants sont annoncés dans l'application.",
        ],
      },
      {
        h: "3. Compte",
        b: [
          "Vous devez avoir au moins 16 ans et fournir des informations exactes.",
          "Vous êtes responsable de vos identifiants et de l'activité de votre compte.",
        ],
      },
      {
        h: "4. Abonnements et paiement",
        b: [
          "Pro est proposé au mois (14,99 $) ou à l'année (149,99 $), taxes applicables incluses.",
          "Les abonnements se renouvellent automatiquement sauf résiliation avant la fin de la période.",
          "Les achats via l'App Store ou Google Play se gèrent et se résilient dans votre compte Apple/Google.",
          "Les consommateurs de l'UE disposent d'un droit de rétractation de 14 jours ; en démarrant immédiatement le service numérique, vous acceptez que l'exécution commence avant la fin du délai.",
        ],
      },
      {
        h: "5. Aucun conseil financier",
        b: [
          "Les contenus, statistiques et résultats IA sont fournis à titre informatif uniquement.",
          "Ils ne constituent pas un conseil en investissement ni une garantie de résultats. Le trading comporte un risque de perte important.",
        ],
      },
      {
        h: "6. Vos contenus",
        b: [
          "Vous conservez vos droits et nous accordez un droit limité de stockage et de traitement pour fournir le service.",
          "Les contenus illicites, contrefaisants, haineux ou trompeurs sont interdits.",
        ],
      },
      {
        h: "7. Usage acceptable",
        b: [
          "Pas de rétro-ingénierie, d'extraction automatisée, d'abus de l'IA ni de contournement des fonctions payantes.",
          "Nous pouvons suspendre les comptes en infraction.",
        ],
      },
      {
        h: "8. Responsabilité",
        b: [
          "Responsabilité illimitée en cas de faute intentionnelle ou lourde et selon la loi impérative.",
          "En cas de négligence légère, responsabilité limitée aux obligations essentielles et au dommage prévisible.",
        ],
      },
      { h: "9. Résiliation", b: ["Vous pouvez supprimer votre compte à tout moment dans l'application."] },
      { h: "10. Dispositions finales", b: [`Droit applicable : ${P}.`, `Dernière mise à jour : ${LEGAL_UPDATED}.`] },
    ],
  },
  it: {
    title: "Termini di servizio",
    intro: `${P}testo modello – da verificare legalmente. Usando ${APP_NAME} accetti questi termini.`,
    sections: [
      { h: "1. Fornitore", b: [`${COMPANY.legalName}, ${COMPANY.street}, ${COMPANY.city}. Contatto: ${CONTACT.legal}`] },
      {
        h: "2. Servizio",
        b: [
          `${APP_NAME} è un diario di trading con statistiche, obiettivi, checklist, funzioni community e analisi AI.`,
          "Le funzioni possono cambiare; le modifiche rilevanti sono annunciate nell'app.",
        ],
      },
      {
        h: "3. Account",
        b: [
          "Devi avere almeno 16 anni e fornire informazioni veritiere.",
          "Sei responsabile delle credenziali e dell'attività del tuo account.",
        ],
      },
      {
        h: "4. Abbonamenti e pagamento",
        b: [
          "Pro è disponibile come abbonamento mensile (14,99 $) o annuale (149,99 $), imposte incluse ove applicabili.",
          "Gli abbonamenti si rinnovano automaticamente salvo disdetta prima della fine del periodo.",
          "Gli acquisti tramite App Store o Google Play si gestiscono e si disdicono nel tuo account Apple/Google.",
          "I consumatori UE hanno 14 giorni di recesso; avviando subito il servizio digitale accetti che l'esecuzione inizi prima della scadenza.",
        ],
      },
      {
        h: "5. Nessuna consulenza finanziaria",
        b: [
          "Contenuti, statistiche e output AI hanno solo scopo informativo.",
          "Non sono consulenza di investimento né garanzia di risultati. Il trading comporta un elevato rischio di perdita.",
        ],
      },
      {
        h: "6. I tuoi contenuti",
        b: [
          "Mantieni i diritti sui tuoi contenuti e ci concedi il diritto limitato di conservarli ed elaborarli per erogare il servizio.",
          "Sono vietati contenuti illeciti, lesivi, d'odio o ingannevoli.",
        ],
      },
      {
        h: "7. Uso consentito",
        b: [
          "Vietati reverse engineering, scraping automatizzato, abuso delle funzioni AI ed elusione delle funzioni a pagamento.",
          "Possiamo sospendere gli account che violano i termini.",
        ],
      },
      {
        h: "8. Responsabilità",
        b: [
          "Rispondiamo illimitatamente per dolo e colpa grave e secondo le norme inderogabili.",
          "Per colpa lieve rispondiamo solo per violazione di obblighi essenziali e nei limiti del danno prevedibile.",
        ],
      },
      { h: "9. Cessazione", b: ["Puoi eliminare il tuo account in qualsiasi momento nell'app."] },
      { h: "10. Disposizioni finali", b: [`Legge applicabile: ${P}.`, `Ultimo aggiornamento: ${LEGAL_UPDATED}.`] },
    ],
  },
};

/* ------------------------------------------------------------------ */
/* IMPRINT                                                             */
/* ------------------------------------------------------------------ */

const imprintTitles: Record<Lang, string> = {
  en: "Legal notice / Imprint",
  de: "Impressum",
  es: "Aviso legal",
  fr: "Mentions légales",
  it: "Note legali",
};

const imprintIntro: Record<Lang, string> = {
  en: `Information according to § 5 DDG / § 18 MStV. ${TODO_MARK}Add: your real company data (name, address, country, contact).`,
  de: `Angaben gemäß § 5 DDG / § 18 MStV. ${TODO_MARK}Ergänzen: echte Unternehmensdaten (Name, Adresse, Land, Kontakt).`,
  es: `Información legal. ${TODO_MARK}Añadir: los datos reales de la empresa (nombre, dirección, país, contacto).`,
  fr: `Informations légales. ${TODO_MARK}À compléter : les données réelles de l'entreprise (nom, adresse, pays, contact).`,
  it: `Informazioni legali. ${TODO_MARK}Da inserire: i dati reali dell'azienda (nome, indirizzo, paese, contatto).`,
};

const odrNotice: Record<Lang, string> = {
  en: "We are neither obliged nor willing to participate in dispute resolution proceedings before a consumer arbitration board.",
  de: "Wir sind nicht verpflichtet und nicht bereit, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.",
  es: "No estamos obligados ni dispuestos a participar en procedimientos de resolución de litigios ante una junta arbitral de consumo.",
  fr: "Nous ne sommes ni tenus ni disposés à participer à une procédure de règlement des litiges devant un organisme de médiation des consommateurs.",
  it: "Non siamo obbligati né disponibili a partecipare a procedure di risoluzione delle controversie davanti a un organismo di conciliazione dei consumatori.",
};

function localizeCompanyDetails(doc: LegalDocContent, lang: Lang): LegalDocContent {
  const localized = getCompanyInfo(lang);
  const localizedContact = getContactInfo(lang);
  const replacements = [
    ...(Object.keys(COMPANY) as Array<keyof typeof COMPANY>).map(
      (key) => [COMPANY[key], localized[key]] as const,
    ),
    ...(Object.keys(CONTACT) as Array<keyof typeof CONTACT>).map(
      (key) => [CONTACT[key], localizedContact[key]] as const,
    ),
  ];
  const translate = (value: string) =>
    replacements.reduce((result, [source, target]) => result.split(source).join(target), value);
  return {
    title: translate(doc.title),
    intro: translate(doc.intro),
    sections: doc.sections.map((section) => ({
      h: translate(section.h),
      b: section.b.map(translate),
    })),
  };
}

export function getImprint(lang: Lang): LegalDocContent {
  const company = getCompanyInfo(lang);
  const contact = getContactInfo(lang);
  return {
    title: imprintTitles[lang],
    intro: imprintIntro[lang],
    sections: [
      {
        h: imprintTitles[lang],
        b: [
          company.legalName,
          company.representative,
          company.street,
          company.city,
          company.country,
          company.register,
          company.vatId,
          company.phone,
          `E-Mail: ${contact.legal}`,
        ],
      },
      {
        h: "EU / ODR",
        b: [
          "https://ec.europa.eu/consumers/odr",
          odrNotice[lang],
        ],
      },
    ],
  };
}

export function getPrivacy(lang: Lang) {
  return localizeCompanyDetails(privacy[lang] ?? privacy.en, lang);
}
export function getTerms(lang: Lang) {
  return localizeCompanyDetails(terms[lang] ?? terms.en, lang);
}

/* ------------------------------------------------------------------ */
/* SUPPORT                                                             */
/* ------------------------------------------------------------------ */

const support: Record<Lang, LegalDocContent> = {
  en: {
    title: "App Support",
    intro: `Welcome to the ${APP_NAME} support! We want to help you if you have questions or problems while using the app.`,
    sections: [
      {
        h: "Need help?",
        b: [
          "If you have questions, technical problems or suggestions for improvement, you can contact us at any time.",
          "Please describe your issue as precisely as possible and mention your username so we can help you faster.",
        ],
      },
      {
        h: "Contact",
        b: [`E-Mail: ${CONTACT.support}`],
      },
      {
        h: "Response time",
        b: [
          "We do our best to answer your request as quickly as possible — usually within 48 hours on business days.",
          "Thank you for using our app!",
        ],
      },
    ],
  },
  de: {
    title: "App-Support",
    intro: `Willkommen beim Support von ${APP_NAME}! Wir möchten dir helfen, falls du Fragen oder Probleme bei der Nutzung unserer App hast.`,
    sections: [
      {
        h: "Du benötigst Hilfe?",
        b: [
          "Bei Fragen, technischen Problemen oder Verbesserungsvorschlägen kannst du uns jederzeit kontaktieren.",
          "Beschreibe dein Anliegen bitte so genau wie möglich und nenne deinen Benutzernamen, damit wir dir schneller helfen können.",
        ],
      },
      {
        h: "Kontakt",
        b: [`E-Mail: ${CONTACT.support}`],
      },
      {
        h: "Antwortzeit",
        b: [
          "Wir bemühen uns, deine Anfrage so schnell wie möglich zu beantworten — in der Regel innerhalb von 48 Stunden an Werktagen.",
          "Vielen Dank, dass du unsere App nutzt!",
        ],
      },
    ],
  },
  es: {
    title: "Soporte de la app",
    intro: `¡Bienvenido al soporte de ${APP_NAME}! Queremos ayudarte si tienes preguntas o problemas al usar la app.`,
    sections: [
      {
        h: "¿Necesitas ayuda?",
        b: [
          "Si tienes preguntas, problemas técnicos o sugerencias de mejora, puedes contactarnos en cualquier momento.",
          "Describe tu problema con el mayor detalle posible e indica tu nombre de usuario para que podamos ayudarte más rápido.",
        ],
      },
      {
        h: "Contacto",
        b: [`E-Mail: ${CONTACT.support}`],
      },
      {
        h: "Tiempo de respuesta",
        b: [
          "Hacemos todo lo posible para responder tu solicitud lo antes posible — normalmente en un plazo de 48 horas en días laborables.",
          "¡Gracias por usar nuestra app!",
        ],
      },
    ],
  },
  fr: {
    title: "Support de l'app",
    intro: `Bienvenue sur le support de ${APP_NAME} ! Nous sommes là pour vous aider en cas de questions ou de problèmes lors de l'utilisation de l'app.`,
    sections: [
      {
        h: "Besoin d'aide ?",
        b: [
          "Pour toute question, problème technique ou suggestion d'amélioration, vous pouvez nous contacter à tout moment.",
          "Décrivez votre demande le plus précisément possible et indiquez votre nom d'utilisateur afin que nous puissions vous aider plus rapidement.",
        ],
      },
      {
        h: "Contact",
        b: [`E-Mail: ${CONTACT.support}`],
      },
      {
        h: "Délai de réponse",
        b: [
          "Nous faisons de notre mieux pour répondre à votre demande le plus rapidement possible — généralement sous 48 heures les jours ouvrés.",
          "Merci d'utiliser notre app !",
        ],
      },
    ],
  },
  it: {
    title: "Supporto dell'app",
    intro: `Benvenuto nel supporto di ${APP_NAME}! Siamo qui per aiutarti in caso di domande o problemi durante l'uso dell'app.`,
    sections: [
      {
        h: "Hai bisogno di aiuto?",
        b: [
          "Per domande, problemi tecnici o suggerimenti di miglioramento puoi contattarci in qualsiasi momento.",
          "Descrivi il tuo problema nel modo più preciso possibile e indica il tuo nome utente, così potremo aiutarti più velocemente.",
        ],
      },
      {
        h: "Contatto",
        b: [`E-Mail: ${CONTACT.support}`],
      },
      {
        h: "Tempi di risposta",
        b: [
          "Facciamo del nostro meglio per rispondere alla tua richiesta il prima possibile — di solito entro 48 ore nei giorni lavorativi.",
          "Grazie per usare la nostra app!",
        ],
      },
    ],
  },
};

export function getSupport(lang: Lang): LegalDocContent {
  const doc = support[lang] ?? support.en;
  const contact = getContactInfo(lang);
  return {
    ...doc,
    sections: doc.sections.map((s) => ({
      ...s,
      b: s.b.map((line) => line.replace(CONTACT.support, contact.support)),
    })),
  };
}
