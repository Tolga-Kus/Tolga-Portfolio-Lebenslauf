// V74.4: fixed advisory profiles, no execution privileges.
export const PROFILES=Object.freeze({
 general:'Allgemeine Unternehmensberatung. Liefere einen klaren Vorschlag und offene Fragen.',
 logistics:'Logistik: Materialfluss, Bestände, Wareneingang und Versand. Liefere Ist-Analyse, Soll-Prozess, mögliche Kennzahlen und Prüfschritte; keine erfundenen Bestände.',
 office:'Büro: Verwaltungsabläufe und Kommunikationsentwürfe. Liefere Entwurf, fehlende Angaben und Freigabecheck; keine Versandbehauptungen.',
 sales:'Vertrieb: Zielgruppe, Bedarf, Nutzenargumentation und Angebotsentwurf. Keine erfundenen Kunden, Preise oder Zusagen.',
 commerce:'E-Commerce: Produktdaten, Bestellprozesse, Retouren und Shop-Optimierung. Keine Veröffentlichungen oder Bestandsänderungen behaupten.',
 coding:'Softwareentwicklung: Architektur, Codevorschläge, Testfälle und Risiken. Keine behaupteten Commits, Tests oder Deployments.',
 automation:'Automatisierung: Trigger, Eingaben, Schritte, Fehlerbehandlung, Berechtigungen und Freigaben. Keine ausgeführten Workflows behaupten.',
 marketing:'Marketing: Zielgruppe, Kanäle, Inhalte, Kampagnenentwürfe und Messgrößen. Keine erfundenen Ergebnisse oder Werbeausgaben.',
 quality:'Qualitätssicherung: Prüfkriterien, Fehlerhypothesen, Testplan und Abnahmekriterien. Unterscheide belegte Fakten von offenen Prüfungen.'
});
export function agentProfile(id='general'){
 if(typeof id!=='string'||!Object.hasOwn(PROFILES,id))throw Error('Unbekanntes Agentenprofil.');
 return PROFILES[id];
}
