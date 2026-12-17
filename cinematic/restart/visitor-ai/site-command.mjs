// V92: deterministic site command router; never executes model-supplied URLs or business actions.
// V130: existing navigation expanded into the canonical public Jarvis menu.
// No arbitrary URLs, model-supplied actions, automatic requests or customer authority.
import {mountDirectTools} from './direct-tools.mjs';
import {mountDirectWebsite} from './direct-website.mjs';
import {mountDirectCrm} from './direct-crm.mjs';
import {mountDirectAutomation} from './direct-automation.mjs';
const additional={
 "visual-dashboards": {
  "label": "Visual Dashboards",
  "path": "design/visual-dashboards.html",
  "group": "Erlebniswelten",
  "level": "lokal",
  "description": "Interaktive Monitore für vorhandene lokale Programme; geschütztes MASCHINE OS separat öffnen.",
  "aliases": ["visual dashboards","visuelle dashboards","command center","produktionsleitstand"]
 },

 "programs": {
  "label": "Programme",
  "path": "programs/",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Reale Werkzeuge mit Testdaten ausführen; Ergebnisse bleiben im Browser.",
  "aliases": [
   "programme",
   "software",
   "werkzeuge"
  ]
 },
 "ramp": {
  "label": "Lieferzeiten berechnen",
  "path": "programs/#ramp",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Terminabweichung, Wartezeit und Abfertigung aus vier Zeitpunkten berechnen.",
  "aliases": [
   "lieferzeiten",
   "wartezeiten",
   "rampe",
   "rampencontrol",
   "lieferzeit"
  ]
 },
 "register": {
  "label": "Lieferverwaltung",
  "path": "programs/ramp-register.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Mehrere Lieferungen erfassen, Abweichungen prüfen und CSV-Berichte erzeugen.",
  "aliases": [
   "lieferverwaltung",
   "lieferregister",
   "wareneingang"
  ]
 },
 "logistics": {
  "label": "Logistik-Arbeitsplatz",
  "path": "programs/logistics-workbench.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Schichtübergaben und Retouren anhand lokaler Beispieldaten bearbeiten.",
  "aliases": [
   "logistiksoftware",
   "schichtübergabe",
   "retouren"
  ]
 },
 "margin": {
  "label": "Deckungsbeitrag",
  "path": "programs/#margin",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Nettoerlös, variable Kosten, Fixkosten und Ergebnis vor Steuern berechnen.",
  "aliases": [
   "deckungsbeitrag",
   "marge",
   "gewinnberechnung"
  ]
 },
 "roi": {
  "label": "Automatisierungsrechner",
  "path": "programs/#roi",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Zeitwert, monatliche Kosten und rechnerische Amortisation vergleichen.",
  "aliases": [
   "roi",
   "automatisierungsrechner",
   "zeitersparnis"
  ]
 },
 "builder": {
  "label": "Webseiten-Builder",
  "path": "programs/website-builder.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "15 Layouts, Farbstile und Inhalte bearbeiten. HTML oder Projektdatei exportieren; nicht veröffentlichen.",
  "aliases": [
   "webseiten-builder",
   "webseiten builder",
   "webseite erstellen",
   "landingpage erstellen",
   "landingpage",
   "funnel erstellen",
   "funnel"
  ]
 },
 "automation": {
  "label": "Automation Studio",
  "path": "programs/automation-studio.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Rechenwerkzeuge zu lokalen Abläufen verbinden und Berichte erzeugen.",
  "aliases": [
   "automation studio",
   "automatisierungsstudio",
   "workflow",
   "automatisierung"
  ]
 },
 "crm": {
  "label": "CRM und Vertrieb",
  "path": "programs/crm.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Beispielkunden, Angebote, Vertriebsphasen und Wiedervorlagen bearbeiten.",
  "aliases": [
   "crm",
   "kundenverwaltung",
   "vertriebszentrale"
  ]
 },
 "controlling": {
  "label": "Controlling",
  "path": "programs/controlling.html",
  "group": "Programme & Berechnungen",
  "level": "lokal",
  "description": "Liefer-, Logistik- und CRM-Berichte zusammenführen und Kennzahlen berechnen.",
  "aliases": [
   "controlling",
   "kennzahlen",
   "unternehmenscontrolling"
  ]
 },
 "design": {
  "label": "Design Factory",
  "path": "design/",
  "group": "Erlebniswelten",
  "level": "demo",
  "description": "Zwölf illustrative Branchenentwürfe und zehn Leistungswelten erkunden.",
  "aliases": [
   "design factory",
   "designbibliothek",
   "designvorlagen",
   "premium design"
  ]
 },
 "spatial": {
  "label": "3D-Unternehmen",
  "path": "design/spatial-studio.html",
  "group": "Erlebniswelten",
  "level": "demo",
  "description": "Etagen, Räume, Kamera und Licht einer geometrischen Unternehmensdemo auswählen.",
  "aliases": [
   "3d unternehmen",
   "3d-unternehmen",
   "räume",
   "etagen"
  ]
 },
 "rampworld": {
  "label": "Logistik-Leitstand",
  "path": "design/logistics-experience.html",
  "group": "Erlebniswelten",
  "level": "demo",
  "description": "Rampen auswählen, Testlieferungen und Wartezeiten analysieren; kein ERP-Anschluss.",
  "aliases": [
   "logistik-leitstand",
   "logistik leitstand",
   "rampenwelt"
  ]
 },
 "desktop": {
  "label": "Virtueller Computer",
  "path": "workspace/desktop.html",
  "group": "Erlebniswelten",
  "level": "lokal",
  "description": "Lokale Arbeitsplatz-Anwendungen, Dateien, Aufgaben, Entwürfe und Spiele öffnen.",
  "aliases": [
   "computer",
   "virtueller computer",
   "desktop"
  ]
 },
 "study": {
  "label": "Learning Campus",
  "path": "lab/studium.html",
  "group": "Erlebniswelten",
  "level": "demo",
  "description": "Vorhandene Lernwelt und Übungsinhalte öffnen.",
  "aliases": [
   "studium",
   "lernen",
   "learning campus"
  ]
 },
 "beatbox": {
  "label": "Beatbox-Labor",
  "path": "lab/beatbox.html",
  "group": "Erlebniswelten",
  "level": "demo",
  "description": "Beatbox-Projekt und vorhandene Laborfunktionen erkunden.",
  "aliases": [
   "beatbox",
   "beatbox-labor"
  ]
 },
 "advisor": {
  "label": "Unternehmensberatung",
  "path": "jarvis/?mode=advisor",
  "group": "Jarvis-Werkzeuge",
  "level": "lokal",
  "description": "Projektbedarf, Problem und möglichen Nutzen strukturiert vorbereiten.",
  "aliases": [
   "unternehmensberatung",
   "projektbrief"
  ]
 },
 "chat": {
  "label": "Lokale KI",
  "path": "jarvis/?mode=chat",
  "group": "Jarvis-Werkzeuge",
  "level": "optional",
  "description": "Freie Fragen und Texte nach bewusstem Modellstart auf kompatiblen Geräten.",
  "aliases": [
   "lokale ki",
   "chat",
   "ki gespräch"
  ]
 },
 "cloud": {
  "label": "Online-KI",
  "path": "jarvis/?mode=cloud",
  "group": "Jarvis-Werkzeuge",
  "level": "gesperrt",
  "description": "Online-Modell benötigt eine gesonderte Serverfreigabe. Kein Start über das Menü.",
  "aliases": [
   "online-ki",
   "online ki"
  ]
 },
 "vision": {
  "label": "Bilder und OCR",
  "path": "jarvis/?mode=vision",
  "group": "Jarvis-Werkzeuge",
  "level": "lokal",
  "description": "Bilder auswählen und lokale Texterkennung starten; Online-Bildanalyse separat freigeben.",
  "aliases": [
   "bilder",
   "ocr",
   "bilder und ocr"
  ]
 },
 "memory": {
  "label": "Gesprächsarchiv",
  "path": "jarvis/?mode=memory",
  "group": "Jarvis-Werkzeuge",
  "level": "lokal",
  "description": "Bewusst gespeicherte lokale Gespräche wieder öffnen.",
  "aliases": [
   "meine chats",
   "gesprächsarchiv"
  ]
 },
 "native": {
  "label": "Nativer Jarvis-Kundenauftrag",
  "path": "customer/",
  "group": "Kundenaufträge",
  "level": "gesperrt",
  "description": "Geschützter Auftrag mit Rückfragen und Webseitenentwurf. Live-Kundenfreigabe noch offen.",
  "aliases": [
   "nativer jarvis",
   "kundenauftrag",
   "jarvis auftrag"
  ]
 },
 "product": {
  "label": "Digitale Produktfabrik",
  "path": "customer/",
  "group": "Kundenaufträge",
  "level": "pilot",
  "description": "Im geschützten Pilotbereich lokale RampenControl-Dateien und geprüftes ZIP vorbereiten. Kein automatischer Verkauf.",
  "aliases": [
   "produktfabrik",
   "digitale produkte",
   "shopify lieferpaket",
   "produktdateien"
  ]
 },
 "shop": {
  "label": "Shopify-Katalog",
  "path": "customer/",
  "group": "Kundenaufträge",
  "level": "pilot",
  "description": "Nur separat freigegebener lesender Katalogzugriff; keine Produktveröffentlichung.",
  "aliases": [
   "shopify",
   "shopify katalog",
   "shop katalog"
  ]
 },
 "service-logistik": {
  "label": "Logistik – Leistungswelt",
  "path": "design/leistung-logistik.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "logistik leistung",
   "leistung logistik"
  ]
 },
 "service-office": {
  "label": "Büro & Kommunikation – Leistungswelt",
  "path": "design/leistung-office.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "büro & kommunikation leistung",
   "leistung büro & kommunikation"
  ]
 },
 "service-sales": {
  "label": "Vertrieb – Leistungswelt",
  "path": "design/leistung-sales.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "vertrieb leistung",
   "leistung vertrieb"
  ]
 },
 "service-shop": {
  "label": "E-Commerce – Leistungswelt",
  "path": "design/leistung-shop.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "e-commerce leistung",
   "leistung e-commerce"
  ]
 },
 "service-social": {
  "label": "Social Media – Leistungswelt",
  "path": "design/leistung-social.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "social media leistung",
   "leistung social media"
  ]
 },
 "service-web": {
  "label": "Webseiten & Funnel – Leistungswelt",
  "path": "design/leistung-web.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "webseiten & funnel leistung",
   "leistung webseiten & funnel"
  ]
 },
 "service-dev": {
  "label": "Softwareentwicklung – Leistungswelt",
  "path": "design/leistung-dev.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "softwareentwicklung leistung",
   "leistung softwareentwicklung"
  ]
 },
 "service-automation": {
  "label": "Automatisierung – Leistungswelt",
  "path": "design/leistung-automation.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "automatisierung leistung",
   "leistung automatisierung"
  ]
 },
 "service-production": {
  "label": "Medienproduktion – Leistungswelt",
  "path": "design/leistung-production.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "medienproduktion leistung",
   "leistung medienproduktion"
  ]
 },
 "service-control": {
  "label": "Unternehmenssteuerung – Leistungswelt",
  "path": "design/leistung-control.html",
  "group": "Leistungen",
  "level": "demo",
  "description": "Problem, Zielprozess, konkreter Nutzen und Nachweisart anhand einer dokumentierten Leistungswelt betrachten.",
  "aliases": [
   "unternehmenssteuerung leistung",
   "leistung unternehmenssteuerung"
  ]
 },
 "template-barber": {
  "label": "Barbershop – Designvorlage",
  "path": "design/vorlage-barber.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "barbershop vorlage",
   "vorlage barbershop"
  ]
 },
 "template-grooming": {
  "label": "Tierpflege – Designvorlage",
  "path": "design/vorlage-grooming.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "tierpflege vorlage",
   "vorlage tierpflege"
  ]
 },
 "template-fashion": {
  "label": "Fashion – Designvorlage",
  "path": "design/vorlage-fashion.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "fashion vorlage",
   "vorlage fashion"
  ]
 },
 "template-pet": {
  "label": "Tierhandlung – Designvorlage",
  "path": "design/vorlage-pet.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "tierhandlung vorlage",
   "vorlage tierhandlung"
  ]
 },
 "template-moving": {
  "label": "Umzug & Logistik – Designvorlage",
  "path": "design/vorlage-moving.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "umzug & logistik vorlage",
   "vorlage umzug & logistik"
  ]
 },
 "template-sushi": {
  "label": "Sushi & Gastronomie – Designvorlage",
  "path": "design/vorlage-sushi.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "sushi & gastronomie vorlage",
   "vorlage sushi & gastronomie"
  ]
 },
 "template-tattoo": {
  "label": "Tattoo – Designvorlage",
  "path": "design/vorlage-tattoo.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "tattoo vorlage",
   "vorlage tattoo"
  ]
 },
 "template-vineyard": {
  "label": "Herkunft & Handwerk – Designvorlage",
  "path": "design/vorlage-vineyard.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "herkunft & handwerk vorlage",
   "vorlage herkunft & handwerk"
  ]
 },
 "template-interior": {
  "label": "Innenarchitektur – Designvorlage",
  "path": "design/vorlage-interior.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "innenarchitektur vorlage",
   "vorlage innenarchitektur"
  ]
 },
 "template-perfume": {
  "label": "Parfüm & Kampagne – Designvorlage",
  "path": "design/vorlage-perfume.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "parfüm & kampagne vorlage",
   "vorlage parfüm & kampagne"
  ]
 },
 "template-surf": {
  "label": "Sport & Produkt – Designvorlage",
  "path": "design/vorlage-surf.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "sport & produkt vorlage",
   "vorlage sport & produkt"
  ]
 },
 "template-renovation": {
  "label": "Renovierung – Designvorlage",
  "path": "design/vorlage-renovation.html",
  "group": "Branchenvorlagen",
  "level": "demo",
  "description": "Interaktiven illustrativen Branchenentwurf erleben; im Webseiten-Builder weitergestalten.",
  "aliases": [
   "renovierung vorlage",
   "vorlage renovierung"
  ]
 }
};
const routes=Object.freeze({
 ...additional,
 home:{label:'Startseite',path:'',aliases:['startseite','hauptseite','portfolio','home']},
 services:{label:'Leistungen und Lösungen',path:'business/',aliases:['leistungen','lösungen','geschäftslösungen','business']},
 functions:{label:'Funktionsübersicht',path:'functions/',aliases:['funktionen','funktionsübersicht','fähigkeiten']},
 saas:{label:'Unternehmenswelt',path:'saas/',aliases:['unternehmenswelt','unternehmensplattform','plattform','saas','unternehmen']},
 board:{label:'Auftragsboard',path:'saas/#company-board',aliases:['aufträge','auftragsboard','auftragsmanagement','kanban']},
 office:{label:'Projektbüro',path:'saas/#company-office',aliases:['projektbüro','projektverwaltung','projekte','unternehmensdateien demo']},
 workspace:{label:'3D-Arbeitsplatz',path:'workspace/',aliases:['3d arbeitsplatz','3d-arbeitsplatz','virtueller arbeitsplatz','arbeitsplatz']},
 customer:{label:'Customer Cloud – geschützter Zugang',path:'customer/',aliases:['customer cloud','kundenbereich','kundenkonto','unternehmenszugang']},
 jarvis:{label:'JARVIS KI-Arbeitsplatz',path:'jarvis/',aliases:['jarvis','ki arbeitsplatz','ki-arbeitsplatz']},
 agents:{label:'JARVIS Auftragszentrale (lokale Demo)',path:'jarvis/?mode=agents',aliases:['agenten','auftragszentrale','agentenzentrale','agentur']},
 knowledge:{label:'JARVIS Wissenssuche',path:'jarvis/?mode=knowledge',aliases:['wissen','wissenssuche','wissensbasis']},
 documents:{label:'JARVIS Dokumentenwerkzeuge',path:'jarvis/?mode=documents',aliases:['dokumente','dokumentenwerkzeuge']},
 pilot:{label:'Pilotprojekt und Anfrage',path:'business/pilot.html',aliases:['pilotprojekt','pilot','anfrage','beratung']},
 contact:{label:'Kontakt',path:'#kontakt',aliases:['kontakt','kontaktaufnahme']}
});
const categories=Object.freeze({home:'Übersicht',services:'Übersicht',functions:'Übersicht',saas:'Übersicht',board:'Kundenaufträge',office:'Kundenaufträge',workspace:'Erlebniswelten',customer:'Kundenaufträge',jarvis:'Übersicht',agents:'Jarvis-Werkzeuge',knowledge:'Jarvis-Werkzeuge',documents:'Jarvis-Werkzeuge',pilot:'Kundenaufträge',contact:'Kundenaufträge'});
const descriptions={home:'Startseite und Gesamtangebot öffnen.',services:'Leistungen und Lösungen im Detail ansehen.',functions:'Dokumentierte Funktionen und Nachweise erkunden.',saas:'Lokale Unternehmenswerkzeuge und Prozessdemos ausprobieren.',board:'Lokales Auftragsboard öffnen; kein externer Auftrag.',office:'Lokale Projekte und Unternehmensdateien in der Demo ansehen.',workspace:'Virtuellen Arbeitsplatz erkunden.',customer:'Geschützter Einladungszugang; Anmeldung und Freigabe erforderlich.',jarvis:'Zentrale Jarvis-Bedienoberfläche öffnen.',agents:'Lokale regelbasierte Aufträge planen und ausführen.',knowledge:'Öffentliches Webseitenwissen ohne Modellstart durchsuchen.',documents:'Eigene Dateien lokal lesen und Textstellen finden.',pilot:'Projektbedarf vorbereiten und Kontaktmöglichkeiten ansehen.',contact:'Kontaktbereich öffnen; keine automatische Nachricht.'};
export const menuEntries=Object.freeze(Object.entries(routes).map(([id,r])=>Object.freeze({id,label:r.label,path:r.path,group:r.group||categories[id],level:r.level||(['customer','pilot','contact'].includes(id)?'pilot':'demo'),description:r.description||descriptions[id]})));
export const demoIds=Object.freeze(['ramp','margin','roi']);
// V136 (#43): select existing local tools only, never execute a command on load.
export const directToolIds=Object.freeze(['ramp','margin','roi','builder','crm','automation']);
export function readDirectToolSelection(search){
 if(typeof search!=='string'||search.length>512)return null;
 const params=new URLSearchParams(search),ids=params.getAll('tool'),modes=params.getAll('mode');
 if(modes.length!==1||modes[0]!=='overview'||ids.length!==1||!directToolIds.includes(ids[0]))return null;
 return menuEntries.some(e=>e.id===ids[0]&&e.level==='lokal')?ids[0]:null;
}
export function sharedMenuManifest(){
 return {schemaVersion:1,entries:menuEntries.map(e=>({...e,aliases:[...routes[e.id].aliases],directTool:e.level==='lokal'&&directToolIds.includes(e.id)}))};
}
export async function runMenuDemo(id,load=()=>import('../programs/program-logic.mjs')){
 if(!demoIds.includes(id))throw Error('Keine lokale Beispielausführung für diesen Bereich.');
 const {calculate}=await load();
 const money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
 if(id==='ramp'){const r=calculate('logistics.ramp.analysis',{planned:480,arrival:490,start:505,end:540});return 'Beispiel: Termin 08:00, Ankunft 08:10, Entladung 08:25–09:00. Verspätung '+r.delayMinutes+' min, Wartezeit '+r.waitMinutes+' min, Abfertigung '+r.handlingMinutes+' min.'}
 if(id==='margin'){const r=calculate('commerce.margin.analysis',{netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20});return 'Beispiel: 20 Stück à 59 €, variable Stückkosten 16 €, Fixkosten 800 €. Deckungsbeitrag '+money(r.contributionCents)+', Ergebnis vor Steuern '+money(r.resultBeforeTaxCents)+'.'}
 const r=calculate('automation.roi.analysis',{minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000});return 'Beispiel: 5 min × 300 Vorgänge = '+r.minutesSavedPerMonth/60+' h monatlich. Kalkulatorischer Zeitwert '+money(r.estimatedTimeValueCents)+', rechnerische Amortisation '+r.paybackMonths+' Monate. Keine garantierte Einsparung.';
}
export function resolveSiteCommand(value){
 if(typeof value!=='string'||value.length>160)return null;
 const q=value.trim().toLocaleLowerCase('de-DE').replace(/[?!]+$/,'').replace(/\s+/g,' ');
 const normalized=q.replace(/^(?:jarvis[,:]?\s+)?(?:öffne|zeige(?: mir)?|zeig(?: mir)?|erkläre(?: mir)?|präsentiere(?: mir)?|gehe zu|geh zu|wechsel(?:e)? zu|navigiere zu|bring mich zu|öffnen)\s+(?:bitte\s+)?(?:(?:den|die|das|der|dem|zum|zur)\s+)?/,'').replace(/\s+bitte$/,'');
 const entry=Object.entries(routes).find(([,v])=>v.aliases.includes(normalized));
 return entry?{id:entry[0],label:entry[1].label,path:entry[1].path}:null;
}
export function mountSiteCommands(root,base,{initialTool=null}={}){
 for(const target of root.querySelectorAll('[data-site-command]')){
  const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
  const form=mk('form'),input=mk('input'),submit=mk('button','Ziel suchen'),result=mk('p'),link=mk('a','Bereich öffnen');
  input.type='text';input.maxLength=160;input.required=true;input.placeholder='Erkläre mir CRM oder öffne den Webseiten-Builder';input.setAttribute('aria-label','JARVIS Webseitenbefehl');
  submit.type='submit';result.setAttribute('role','status');link.hidden=true;
  const title=mk('strong','JARVIS · Zentrales Funktionsmenü'),help=mk('p','Alles an einem Ort: Bereich auswählen, erklären lassen und öffnen. Drei Rechenbeispiele direkt ausführen. Lokale Auswahl, keine automatische KI- oder Geschäftsausführung.');
  const quick=mk('div');quick.style.display='flex';quick.style.flexWrap='wrap';quick.style.gap='6px';
  const select=mk('select');select.setAttribute('aria-label','Jarvis Funktionsauswahl');
  const placeholder=mk('option','Alle Bereiche – bitte auswählen');placeholder.value='';select.append(placeholder);
  for(const group of [...new Set(menuEntries.map(e=>e.group))]){
   const g=mk('optgroup');g.label=group;
   for(const e of menuEntries.filter(e=>e.group===group)){const o=mk('option',e.label);o.value=e.id;g.append(o)}select.append(g);
  }
  const demo=mk('button','Lokales Rechenbeispiel ausführen');demo.type='button';demo.hidden=true;
  const output=mk('p');output.setAttribute('role','status');
  const direct=mk('div'),directTools=mountDirectTools(direct),directWebsite=mountDirectWebsite(direct),directCrm=mountDirectCrm(direct),directAutomation=mountDirectAutomation(direct);
  let selected=null,revision=0;
  const display=cmd=>{revision++;selected=null;link.hidden=true;link.removeAttribute('href');demo.hidden=true;demo.disabled=false;output.textContent='';directTools.select(null);directWebsite.select(null);directCrm.select(null);directAutomation.select(null);
   const entry=cmd&&menuEntries.find(e=>e.id===cmd.id);
   if(!entry){select.value='';result.textContent='Kein bekannter Bereich. Bitte ein Menüelement auswählen. Externe Aktionen sind hier nicht verfügbar.';return}
   const url=new URL(entry.path,base);if(url.origin!==base.origin)throw Error('Ungültiges Ziel');
   selected=entry;select.value=entry.id;result.textContent=entry.label+' · '+({lokal:'Lokales Werkzeug',demo:'Demo / Information',pilot:'Geschützter Pilot / Freigabe',optional:'Optionaler Modellstart',gesperrt:'Nicht für Live-Ausführung freigegeben'}[entry.level])+': '+entry.description;
   link.href=url.href;link.textContent=entry.label+' öffnen ↗';link.hidden=false;demo.hidden=!demoIds.includes(entry.id);directTools.select(entry.id);directWebsite.select(entry.id);directCrm.select(entry.id);directAutomation.select(entry.id);
  };
  select.onchange=()=>display(select.value?{id:select.value}:null);
  demo.onclick=async()=>{if(!selected||!demoIds.includes(selected.id))return;const current=revision,id=selected.id;demo.disabled=true;output.textContent='Berechnung läuft …';try{const value=await runMenuDemo(id);if(current===revision)output.textContent=value}catch{if(current===revision)output.textContent='Beispiel konnte nicht ausgeführt werden. Programm direkt öffnen.'}finally{if(current===revision)demo.disabled=false}};
  for(const id of ['programs','builder','crm','automation','design','native']){const b=mk('button',routes[id].label);b.type='button';b.onclick=()=>display({id});quick.append(b)}
  form.append(input,submit);form.onsubmit=e=>{e.preventDefault();display(resolveSiteCommand(input.value))};
  target.append(title,help,form,select,quick,result,link,demo,output,direct);
  if(directToolIds.includes(initialTool)&&menuEntries.some(e=>e.id===initialTool&&e.level==='lokal')&&target.closest('#workspace-overview'))display({id:initialTool});
 }
}
