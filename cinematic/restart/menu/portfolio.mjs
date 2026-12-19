// MASCHINE OS customer portfolio: what was built with the platform, each entry labelled honestly as own project,
// example, template or platform tool. No customer names, results or testimonials are claimed.

/** @typedef {'Eigenes Projekt'|'Beispiel-Webseite'|'Vorlage'|'Plattform-Werkzeug'|'Fallbeispiel'} Kind */
/** @typedef {{id:string, title:string, kind:Kind, line:string, points:readonly string[], href:string, external?:boolean, shot:string, gallery?:readonly [string,string][], extra?:readonly {href:string,label:string}[]}} Project */

/** @type {readonly Project[]} */
export const PROJECTS = Object.freeze([
  {
    id: 'grok-plattform',
    title: 'MASCHINE OS – Plattform-Frontend „Arbeit vereinfachen. Wirkung messen.“',
    kind: 'Eigenes Projekt',
    line: 'Eigene Plattformseite, mit Grok gebaut: sieben Frontends, eine Werkbank mit Rechnungen und ein Register aller Leistungen.',
    points: [
      'Start mit drei lokal prüfbaren Abläufen: Wareneingang, Kunden-E-Mail, Shop-Preis',
      'Werkbank: Rampe, Deckungsbeitrag, Automatisierung – ausdrücklich nur Beispiele',
      'Register: 10 Leistungen, 22 Fälle, 70 Aufträge, 192 Phasen an einem Ort',
      'Nischen-Frontends: Friseur, Bau / Handwerk, Kreativagentur, Designstudio, Software / SaaS, Kanzlei',
    ],
    href: 'https://lunar-zephyr-wolf-blade.grok.me/',
    external: true,
    shot: 'grok-home',
    gallery: [['grok-atelier', 'Atelier-Frontend'], ['grok-werkbank', 'Werkbank: drei Rechnungen']],
    extra: [
      { href: 'https://lunar-zephyr-wolf-blade.grok.me/frontend/atelier', label: 'Atelier-Frontend' },
      { href: 'https://lunar-zephyr-wolf-blade.grok.me/frontend/nische/friseur', label: 'Nische Friseur' },
      { href: 'https://lunar-zephyr-wolf-blade.grok.me/werkbank', label: 'Werkbank' },
    ],
  },
  {
    id: 'dachkraft',
    title: 'DachKraft – Anfrage, Kundenportal, Angebot',
    kind: 'Fallbeispiel',
    line: 'Vom validierten Formular über Ticket und Kundenansicht bis zum versionierten Angebot.',
    points: ['Lokale Abnahmen laut dokumentierten PRs', 'Synthetische Daten, kein echter Kunde', 'Zahlung und produktive CRM-Integration nicht belegt'],
    href: 'functions/fall-dachkraft.html',
    shot: 'fall-dachkraft',
  },
  {
    id: 'site-factory',
    title: 'Website-Fabrik – drei Beispiel-Webseiten',
    kind: 'Beispiel-Webseite',
    line: 'Aus Markenregeln und Design-Tokens erzeugte Seiten, jede durch eine Qualitätsprüfung.',
    points: ['Barber Studio', 'Handwerk / Werkstatt', 'Praxis / Studio'],
    href: 'site-factory/',
    shot: 'sf-barber',
    extra: [
      { href: 'site-factory/barber.html', label: 'Barber' },
      { href: 'site-factory/handwerk.html', label: 'Handwerk' },
      { href: 'site-factory/praxis.html', label: 'Praxis' },
    ],
  },
  {
    id: 'composed',
    title: 'Design-Engine – zusammengesetzte Entwürfe',
    kind: 'Beispiel-Webseite',
    line: 'Aus einem Briefing zusammengesetzte Seitenentwürfe für Salon, Bau und Kanzlei.',
    points: ['Als Entwurf gekennzeichnet', 'Selbst gehostete Schriften und Effekte', 'Gleiche Bausteine, andere Marke'],
    href: 'design-engine/composed/friseur-funnel/',
    shot: 'composed-friseur',
    extra: [
      { href: 'design-engine/composed/handwerk-gemischt/', label: 'Bau' },
      { href: 'design-engine/composed/kanzlei-markenfarben/', label: 'Kanzlei' },
    ],
  },
  {
    id: 'vorlagen',
    title: 'Cinematic Design Factory – Branchen-Vorlagen',
    kind: 'Vorlage',
    line: 'Zwölf Vorlagen von Barber bis Weingut als Ausgangspunkt für eine eigene Seite.',
    points: ['Barber, Grooming, Tattoo, Sushi, Weingut, Mode, Parfum, Interior, Renovierung, Umzug, Tierbedarf, Surfen'],
    href: 'design/',
    shot: 'design',
    extra: [
      { href: 'design/vorlage-barber.html', label: 'Barber' },
      { href: 'design/vorlage-vineyard.html', label: 'Weingut' },
      { href: 'design/vorlage-interior.html', label: 'Interior' },
    ],
  },
  {
    id: 'frontend-studio',
    title: 'Frontend-Studio – Showroom',
    kind: 'Plattform-Werkzeug',
    line: 'Vorlagen, Effekte und Design-DNA nebeneinander vergleichen, bevor ein Auftrag startet.',
    points: ['Ein Designsystem für App, Plattform, Kundenportal und Website', 'Jede Vorlage läuft live, ohne fremde Server', 'Nischen von Friseur bis Fahrschule'],
    href: 'frontend-studio/',
    shot: 'frontend-studio',
  },
  {
    id: 'jarvis',
    title: 'JARVIS – KI-Arbeitsplatz',
    kind: 'Plattform-Werkzeug',
    line: 'Öffentlicher KI-Arbeitsbereich im Browser zum Ausprobieren.',
    points: ['Lokale Werkzeuge und optionale KI', 'Keine Verbindung zu privaten Unternehmenskonten'],
    href: 'jarvis/',
    shot: 'jarvis',
    extra: [{ href: 'saas/', label: 'Unternehmensarbeitsplatz' }],
  },
  {
    id: 'programs',
    title: 'Programme zum Ausprobieren',
    kind: 'Plattform-Werkzeug',
    line: 'Drei rechnende Werkzeuge, z. B. RampenControl – ohne Anmeldung und ohne externe Datenübertragung.',
    points: ['Läuft lokal im Browser', 'Nur mit Beispieldaten verwenden'],
    href: 'programs/',
    shot: 'programs',
  },
])
