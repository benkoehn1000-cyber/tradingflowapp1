import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { BookOpen, ChartNoAxesCombined, Target, Smartphone } from "lucide-react";
import logo from "@/assets/logo.png.asset.json";

const content = {
  de: { badge: "DEIN TRADING. DEIN FORTSCHRITT.", intro: "Dein Trading-Journal, direkt auf dem iPhone.", description: "Dokumentiere deine Trades, analysiere deine Charts und behalte deine Ziele im Blick – alles an einem Ort.", app: "In der App verfügbar", open: "Öffne Trading Flow in der App auf deinem iPhone.", titles: ["Trading-Journal", "Chart-Analyse", "Ziele & Routinen"], details: ["Trades, Notizen und Emotionen an einem Ort.", "KI-gestützte Analyse deiner Chart-Screenshots.", "Deine Ziele und Checklisten im Blick."], support: "App-Support", terms: "Nutzungsbedingungen", privacy: "Datenschutz", imprint: "Impressum" },
  en: { badge: "YOUR TRADING. YOUR PROGRESS.", intro: "Your trading journal, right on your iPhone.", description: "Document your trades, analyse your charts and track your goals – all in one place.", app: "Available in the app", open: "Open Trading Flow in the app on your iPhone.", titles: ["Trading journal", "Chart analysis", "Goals & routines"], details: ["Trades, notes and emotions in one place.", "AI-powered analysis of your chart screenshots.", "Keep your goals and checklists in view."], support: "App support", terms: "Terms of service", privacy: "Privacy", imprint: "Imprint" },
  es: { badge: "TU TRADING. TU PROGRESO.", intro: "Tu diario de trading, en tu iPhone.", description: "Registra tus operaciones, analiza tus gráficos y sigue tus objetivos – todo en un solo lugar.", app: "Disponible en la app", open: "Abre Trading Flow en la app de tu iPhone.", titles: ["Diario de trading", "Análisis de gráficos", "Objetivos y rutinas"], details: ["Operaciones, notas y emociones en un lugar.", "Análisis con IA de tus capturas de gráficos.", "Tus objetivos y listas de control a la vista."], support: "Soporte", terms: "Términos de servicio", privacy: "Privacidad", imprint: "Aviso legal" },
  fr: { badge: "VOTRE TRADING. VOS PROGRÈS.", intro: "Votre journal de trading, sur votre iPhone.", description: "Documentez vos trades, analysez vos graphiques et suivez vos objectifs – au même endroit.", app: "Disponible dans l’app", open: "Ouvrez Trading Flow dans l’app sur votre iPhone.", titles: ["Journal de trading", "Analyse de graphiques", "Objectifs et routines"], details: ["Trades, notes et émotions au même endroit.", "Analyse par IA de vos captures de graphiques.", "Gardez vos objectifs et checklists en vue."], support: "Assistance", terms: "Conditions d’utilisation", privacy: "Confidentialité", imprint: "Mentions légales" },
  it: { badge: "IL TUO TRADING. I TUOI PROGRESSI.", intro: "Il tuo diario di trading, sul tuo iPhone.", description: "Registra i tuoi trade, analizza i grafici e segui i tuoi obiettivi – tutto in un unico posto.", app: "Disponibile nell’app", open: "Apri Trading Flow nell’app sul tuo iPhone.", titles: ["Diario di trading", "Analisi dei grafici", "Obiettivi e routine"], details: ["Trade, note ed emozioni in un unico posto.", "Analisi con IA degli screenshot dei tuoi grafici.", "Tieni sotto controllo obiettivi e checklist."], support: "Supporto", terms: "Termini di servizio", privacy: "Privacy", imprint: "Note legali" },
};

export function AppWebsite() {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "en").split("-")[0];
  const copy = content[language as keyof typeof content] || content.en;
  return (
    <main className="min-h-screen bg-background text-foreground tracking-normal">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-6 py-5">
        <Link to="/" className="flex items-center gap-3 font-semibold"><img src={logo.url} alt="" className="h-9 w-9 object-contain" />Trading Flow</Link>
        <Link to="/legal/support" className="text-sm text-muted-foreground hover:text-foreground">{copy.support}</Link>
      </header>
      <section className="mx-auto flex max-w-3xl flex-col items-center px-6 pb-12 pt-8 text-center sm:pb-16 sm:pt-12">
        <img src={logo.url} alt="Trading Flow" className="mb-7 h-24 w-24 object-contain sm:h-28 sm:w-28" />
        <p className="mb-4 text-xs font-semibold text-primary">{copy.badge}</p>
        <h1 className="text-4xl font-semibold sm:text-6xl">Trading Flow</h1>
        <p className="mt-5 text-xl font-medium sm:text-2xl">{copy.intro}</p>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">{copy.description}</p>
        <div className="mt-8 flex items-center gap-2 text-sm font-semibold text-primary"><Smartphone className="h-5 w-5" />{copy.app}</div>
        <p className="mt-2 text-sm text-muted-foreground">{copy.open}</p>
      </section>
      <section className="border-y border-border bg-card/40">
        <div className="mx-auto grid max-w-5xl gap-8 px-6 py-9 sm:grid-cols-3 sm:gap-10">
          {[BookOpen, ChartNoAxesCombined, Target].map((Icon, index) => <div key={copy.titles[index]}><Icon className={`mb-4 h-6 w-6 ${index === 0 ? "text-primary" : index === 1 ? "text-accent" : "text-warning"}`} /><h2 className="text-base font-semibold">{copy.titles[index]}</h2><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{copy.details[index]}</p></div>)}
        </div>
      </section>
      <footer className="mx-auto flex max-w-5xl flex-wrap justify-center gap-x-6 gap-y-3 px-6 py-7 text-xs text-muted-foreground">
        <Link to="/legal/terms">{copy.terms}</Link><Link to="/legal/privacy">{copy.privacy}</Link><Link to="/legal/imprint">{copy.imprint}</Link><Link to="/legal/support">{copy.support}</Link>
      </footer>
    </main>
  );
}