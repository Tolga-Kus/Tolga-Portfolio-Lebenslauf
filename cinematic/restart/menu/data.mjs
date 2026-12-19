// Menu redesign (owner 19.12.2026): one place that says, for every menu destination, what a visitor gets there,
// what they can do there, and which self-hosted picture represents it. Wording stays factual: no invented customers,
// numbers or results. Counts come from the existing data files, never from this module.

/** @typedef {{title:string, line:string, img:string, steps?:readonly string[], shot?:string}} Entry */

/** Top-level destinations, keyed by the path relative to the site root (hash kept, no leading ./). */
export const ENTRIES = Object.freeze({
  '': { title: 'Home / Startseite', line: 'Worum es geht, zehn Leistungen, eine Beispiel-Demo und der Kontakt.', img: 'shot:home' },
  '#dienstleistungen': { title: 'Dienstleistungen', line: 'Zehn Leistungsbereiche: Problem wählen, passende Lösung öffnen.', img: 'shot:home-services' },
  'functions/': {
    title: '26 Funktionen & Nachweise', line: 'Was das System kann – jeweils mit datiertem Nachweisstand.', img: 'shot:functions',
    steps: ['Funktion auswählen', 'Nachweisstand und Grenzen lesen', 'Passenden Praxisfall öffnen'],
  },
  'functions/#praxisfaelle': { title: '22 Praxisfälle', line: 'Dokumentierte Fälle und Pilotvorschläge zum Durchklicken.', img: 'shot:praxis' },
  'business/leistungen.html': {
    title: 'Leistungen & Nachweise', line: 'Drei Stufen von Analyse bis Betrieb – und was die Dokumentation belegt.', img: 'tool-leistungen', shot: 'leistungen',
    steps: ['Stufe wählen: Analyse, Pilot oder Ausbau', 'Umfang und Abgrenzung prüfen', 'Projektbrief vorbereiten'],
  },
  'business/phasen.html': {
    title: '192 Roadmap-Phasen', line: 'Der vollständige Entwicklungsplan, filterbar nach Kapitel und Status.', img: 'tool-phasen', shot: 'phasen',
    steps: ['Kapitel im Filter wählen', 'Status eingrenzen (integriert / geplant)', 'Phase aufklappen: Fallbeispiel & Anwendung'],
  },
  'business/#wirtschaftlichkeit': {
    title: 'Wirtschaftlichkeitsrechner', line: 'Eigene Zahlen eingeben und eine Modellrechnung sehen – keine Zusage.', img: 'tool-rechner', shot: 'rechner',
    steps: ['Vorgänge pro Monat und Minuten eintragen', 'Stundensatz und Kosten ergänzen', 'Modellrechnung lesen – sie ersetzt keine Analyse'],
  },
  'business/pilot.html': {
    title: 'Pilot-Konfigurator', line: 'Einen strukturierten Projektbrief vorbereiten. Nichts wird automatisch gesendet.', img: 'tool-pilot', shot: 'pilot',
    steps: ['Branche und Projektbereich wählen', 'Menge, Minuten, Problem und Ziel eintragen', 'Brief kopieren oder als Datei speichern'],
  },
  'functions/control/': {
    title: 'Jarvis Kontrollcockpit', line: 'Wie eine Aktion vom Entwurf über die Freigabe zum Nachweis läuft.', img: 'tool-cockpit', shot: 'control',
    steps: ['Vier Schritte der kontrollierten Aktion ansehen', 'Freigabepunkte erkennen', 'Nachweis nachvollziehen'],
  },
  'uebersicht.html': { title: 'Alles auf einen Blick', line: 'Jeder Menüpunkt mit Bild, Kurzbeschreibung und Direktlink.', img: 'hero-overview' },
  'business/kundenprojekte.html': { title: 'Kundenportfolio', line: 'Mit MASCHINE OS gebaute Webseiten, Vorlagen und Werkzeuge mit Vorschau.', img: 'shot:fall-dachkraft' },
  'overview.html': { title: 'Suchbare Gesamtübersicht', line: 'Das vollständige Archiv aller Seiten mit Suche.', img: 'shot:overview' },
})

/** Links that later build steps append to the menu; titles come from the link text, these add line and picture. */
export const EXTRAS = Object.freeze({
  'saas/': { line: 'Unternehmensarbeitsplatz mit Jarvis-Assistent im Browser.', img: 'shot:saas' },
  'jarvis/': { line: 'Öffentlicher KI-Arbeitsbereich mit lokalen Werkzeugen.', img: 'shot:jarvis' },
  'customer/': { line: 'Anmeldung für Unternehmen mit eigenem Arbeitsbereich.', img: 'shot:customer' },
  'programs/': { line: 'Drei rechnende Werkzeuge, ohne Anmeldung, nur Beispieldaten.', img: 'shot:programs' },
  'design/': { line: 'Gestaltungskatalog mit Vorlagen für Branchen-Webseiten.', img: 'shot:design' },
  'site-factory/': { line: 'Aus Markenregeln geprüfte Beispiel-Webseiten erzeugen.', img: 'shot:sf-barber' },
  'design/visual-dashboards.html': { line: 'Dashboards für Kennzahlen und Abläufe als Vorschau.', img: 'shot:dashboards' },
  'frontend-studio/': { line: 'Ein Designsystem: alle Vorlagen live im Showroom.', img: 'shot:frontend-studio' },
})

/** Pictures for the four expandable groups and their sub-pages. */
export const GROUP_IMG = Object.freeze({ services: 'svc-logistik', sectors: 'sec-industrie', chains: 'ch-jarvis', cases: 'svc-automation' })
export const SERVICE_IMG = Object.freeze({
  logistik: 'svc-logistik', office: 'svc-office', sales: 'svc-sales', shop: 'svc-shop', social: 'svc-social',
  web: 'svc-web', dev: 'svc-dev', automation: 'svc-automation', production: 'svc-production', control: 'svc-control',
})
export const SECTOR_IMG = Object.freeze({
  industrie: 'sec-industrie', handel: 'sec-handel', dienstleistung: 'sec-dienstleistung',
  handwerk: 'sec-handwerk', agenturen: 'sec-agenturen', software: 'sec-software',
})
export const CHAIN_IMG = Object.freeze({
  recruiting: 'ch-recruiting', b2b: 'ch-b2b', products: 'ch-products', creative: 'ch-creative',
  commerce: 'ch-commerce', marketing: 'ch-marketing', academy: 'ch-academy', jarvis: 'ch-jarvis',
})

/** How-to strips for tool pages (page file relative to business/ → menu entry key). */
export const TOOL_PAGES = Object.freeze({
  'leistungen.html': 'business/leistungen.html',
  'phasen.html': 'business/phasen.html',
  'pilot.html': 'business/pilot.html',
  'index.html': 'business/#wirtschaftlichkeit',
})
