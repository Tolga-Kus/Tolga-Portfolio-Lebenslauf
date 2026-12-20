// Branch-specific editorial plans. Illustrative examples are explicitly labelled, never client facts.
import { esc } from './template.mjs';
import { validateDraft } from './draft-contract.mjs';
import { copyFor, markForm, wireForms, INTAKE_CSS, intakeScript } from './intake.mjs';
import { offerParts } from './offer.mjs';
import { contrast } from './theme.mjs';

const profiles = {
 undertone: ['Friseursalon','Schnitt & Styling','So läuft der Salonbesuch ab','Termin anfragen','Dein Look beginnt mit einer Idee.','Schnitt, Farbe und Styling als mögliche Schwerpunkte für eine Salon-Webseite.',['Haarschnitt passend zum gewünschten Look','Coloration und Farbberatung','Styling und Pflege'],['Wunsch und Termin abstimmen','Beratung und Leistungsumfang klären','Termin im Salon bestätigen'],['Leistungen und Preisliste','Salonfotos und Team','Adresse und Öffnungszeiten','Buchungssystem']],
 ashlar: ['Bau & Handwerk','Bau- und Handwerksleistungen','Vom Erstkontakt zum Projekt','Projekt anfragen','Platz für dein nächstes Bauprojekt.','Eine übersichtliche Handwerker-Webseite für Leistungen und Projektanfragen.',['Sanierung und Modernisierung','Ausbau und Reparatur','Projektplanung und Materialauswahl'],['Projekt beschreiben','Aufmaß und Umfang abstimmen','Angebot prüfen'],['Gewerke und Einsatzgebiet','Projektfotos und Referenzen','Zulassungen und Versicherung','Angebot und Terminablauf']],
 sillage: ['Kreativagentur','Kreativleistungen','Von der Idee zur Kampagne','Kampagne anfragen','Ideen, die etwas in Bewegung bringen.','Ein Konzept für die Präsentation von Kampagnen, Medien und kreativer Zusammenarbeit.',['Markenentwicklung','Kampagnenkonzeption','Foto- und Videoproduktion'],['Briefing aufnehmen','Konzept und Medien abstimmen','Umsetzung und Übergabe planen'],['Tatsächliche Leistungen','Projektportfolio und Nutzungsrechte','Team und Produktionskapazität','Kontakt']],
 onda: ['Designstudio','Designleistungen','So entsteht das Design','Designprojekt anfragen','Design mit einem klaren Zweck.','Ein Konzept für digitale Produkte, Marken und Erlebnisse.',['Webdesign und UX/UI','Visuelle Identität','Interaktive Web-Erlebnisse'],['Ziele und Zielgruppe klären','Designrichtung entwerfen','Prototyp und Übergabe abstimmen'],['Portfolio und Referenzen','Leistungspakete','Projektablauf und Nutzungsrechte','Kontakt']],
 murmur: ['Software & KI','Softwarefunktionen','Vom Prozess zur Lösung','Demo anfragen','Abläufe übersichtlich organisieren.','Eine Produktseite für nachvollziehbare digitale Arbeitsabläufe und KI-Unterstützung.',['Prozesse erfassen und strukturieren','Automatisierungen planen','Ergebnisse und Freigaben nachvollziehen'],['Anwendungsfall beschreiben','Funktionsumfang und Integration prüfen','Pilot und Abnahme planen'],['Verifizierte Funktionen und Integrationen','Produktdemo und Datenverarbeitung','Preismodell und Support','Sicherheits- und Freigabekonzept']],
 fellgate: ['Kanzlei','Rechtsgebiete','Ablauf einer Mandatsanfrage','Beratung anfragen','Orientierung für dein Anliegen.','Eine Kanzlei-Webseite, die Leistungen und Kontakt verständlich darstellt.',['Rechtsgebiete übersichtlich darstellen','Ansprechpartner nach Fachgebiet finden','Erstkontakt vorbereiten'],['Anliegen kurz beschreiben','Zuständigkeit und Mandatsannahme klären','Beratungstermin abstimmen'],['Zugelassene Anwälte und Rechtsgebiete','Kanzleistandort und Kontaktdaten','Vergütung und Mandatsbedingungen','Berufsrechtliche Angaben']],
 hwaro: ['Restaurant','Speisen & Getränke','Den Besuch planen','Tisch anfragen','Vorfreude auf den nächsten Restaurantbesuch.','Ein Gastronomie-Konzept mit Speisekarte, Atmosphäre und Reservierungsanfrage.',['Speisekarte nach Kategorien','Getränke und besondere Angebote','Restaurant und Atmosphäre entdecken'],['Personenzahl und Wunschzeit nennen','Verfügbarkeit bestätigen lassen','Besuch planen'],['Aktuelle Speisekarte mit Preisen und Allergenhinweisen','Fotos des Restaurants und der Gerichte','Öffnungszeiten und Adresse','Reservierungssystem']],
 glaze: ['Nagelstudio','Nageldesign & Maniküre','Der Weg zum Wunschtermin','Termin anfragen','Farbe, Form und Stil.','Ein Studio-Konzept mit Designgalerie, Leistungen und Terminanfrage.',['Maniküre','Nageldesign und Farbwahl','Pflege und Auffrischung'],['Designwunsch beschreiben','Leistung und Preis abstimmen','Termin bestätigen'],['Leistungen, Preise und Dauer','Eigene Designgalerie und Team','Studioadresse und Öffnungszeiten','Terminbuchung']],
 pipit: ['Logopädie','Therapieangebote','Anfrage und Ersttermin','Praxis anfragen','Verständlicher Zugang zur Praxis.','Ein Praxis-Konzept, das Informationen und Kontaktmöglichkeiten klar bündelt.',['Therapiebereiche vorstellen','Zielgruppen und Ansprechpartner erläutern','Praxis und Ablauf erklären'],['Unverbindliche Kontaktanfrage stellen','Voraussetzungen mit der Praxis klären','Termin vereinbaren'],['Therapieangebot und Qualifikationen','Praxisstandort und Erreichbarkeit','Verordnung und Kosteninformationen','Datensparsame Kontaktwege']],
 footnote: ['Podologie','Behandlungsangebote','Anfrage und Praxisbesuch','Termin anfragen','Informationen rund um den Praxisbesuch.','Ein Praxis-Konzept für Leistungen, Qualifikationen und Kontaktmöglichkeiten.',['Podologische Leistungen vorstellen','Praxis und Behandlungsablauf erläutern','Informationen zur Terminvereinbarung'],['Praxis kontaktieren','Voraussetzungen und Kosten klären','Termin bestätigen'],['Qualifikationen und tatsächliche Leistungen','Kosten und Verordnungen','Standort und Öffnungszeiten','Datensparsame Kontaktwege']],
 merge: ['Fahrschule','Führerscheinklassen','Der Weg zur Ausbildung','Anmeldung anfragen','Der nächste Schritt zum Führerschein.','Ein Fahrschul-Konzept für Ausbildung, Unterricht und Anmeldung.',['Führerscheinklassen im Überblick','Theorie- und Praxisunterricht','Fahrzeuge und Fahrlehrer vorstellen'],['Gewünschte Klasse auswählen','Ausbildungsbedingungen und Kosten klären','Anmeldung abstimmen'],['Angebotene Klassen und Preise','Fahrzeuge, Fahrlehrer und Unterrichtszeiten','Standort und Kontakt','Anmeldevoraussetzungen']],
 'two-buckets': ['Fahrzeugaufbereitung','Fahrzeugpflege','Von der Anfrage zur Aufbereitung','Aufbereitung anfragen','Pflege für dein Fahrzeug.','Ein Aufbereitungs-Konzept mit Leistungen, Fahrzeuggalerie und Anfrage.',['Innenraumreinigung','Lackpflege und Aufbereitung','Oberflächenschutz'],['Fahrzeug und Pflegewunsch beschreiben','Zustand und Leistungspaket abstimmen','Termin und Angebot bestätigen'],['Tatsächliche Leistungspakete und Preise','Eigene Fahrzeugbilder und Referenzen','Standort und Öffnungszeiten','Terminabwicklung']],
};
export function branchProfile(id) {
 const p=Object.hasOwn(profiles,id)&&profiles[id];
 if(!p)throw Error('Keine Branchenstruktur für diese Vorlage');
 const [label,services,process,cta,headline,subheadline,benefits,steps,required]=p;
 return {label,services,process,cta,headline,subheadline,benefits,steps,required};
}
export function conceptDraft(id) {
 const p=branchProfile(id);
 return {topic_title:'Branchenkonzept · '+p.label,hero:{headline:p.headline,subheadline:p.subheadline},benefits:p.benefits,how_it_works:p.steps,faq:[],cta:p.cta};
}
export function branchContentProblem(brief) {
 if(brief.branchContent===undefined)return null;
 if(brief.mode==='live')return 'live page not ready: Branchenentwurf benötigt bestätigte Fakten und Freigabe';
 try{validateDraft(brief.branchContent);branchProfile(brief.base)}catch(e){return e.message}
 return null;
}
const block=(id,title,body)=>'<section class="bc-section" id="'+id+'"><h2>'+esc(title)+'</h2>'+body+'</section>';
const cards=(items,ordered=false)=>'<'+(ordered?'ol':'ul')+' class="bc-cards">'+items.map(x=>'<li>'+esc(x)+'</li>').join('')+'</'+(ordered?'ol':'ul')+'>';
export function renderBranchContent(brief,base,theme,head,assetBase,plan) {
 const d=validateDraft(brief.branchContent),p=branchProfile(base.id);
 const cta=brief.mode==='angebot'?'Webseitenangebot besprechen':d.cta;
 const concept=brief.mode==='demo'&&brief.slug==='branchenkonzept-'+base.id;
 const main=[],nav=[],sections=[],problems=[...p.required.map(f=>'Kundendaten erforderlich: '+f)];
 const add=(id,role,title,body,link=true)=>{
  main.push(block(id,title,body));sections.push({key:base.id+'#'+id,role});
  if(link)nav.push('<a href="#'+id+'">'+esc(title)+'</a>');
 };
 const heroId=plan.sections.find(s=>s.role==='hook'&&s.template===base.id)?.anchor;
 if(!heroId)throw Error('Branchenentwurf benötigt eigenen Einstieg');
 const hero=base.sections.get(heroId);
 const img=hero?.markup.match(/<img\b[^>]*\ssrc="(img\/[\w.-]+\.(?:webp|jpe?g|png|avif))"/i)?.[1];
 if(img)problems.push('Eigenes, freigegebenes Bildmotiv erforderlich');
 const media=img?'<figure><img src="'+esc(assetBase+'templates/'+base.id+'/'+img)+'" alt="Branchenbezogenes Beispielmotiv"><figcaption>Beispielmotiv</figcaption></figure>':'';
 sections.push({key:base.id+'#'+heroId,role:'hook'});
 if(d.problem||d.solution)add('mos-konzept','loesung','Das Anliegen', [d.problem,d.solution].filter(Boolean).map(x=>'<p>'+esc(x)+'</p>').join(''),false);
 if(d.benefits.length)add('mos-leistungen','leistungen',p.services,(concept?'':'<p>Vorteile des Entwurfs</p>')+cards(d.benefits));
 if(d.how_it_works.length)add('mos-ablauf','ablauf',p.process,cards(d.how_it_works,true));
 if(d.faq.length)add('mos-fragen','faq','Häufige Fragen',d.faq.map(q=>'<details><summary>'+esc(q.question)+'</summary><p>'+esc(q.answer)+'</p></details>').join(''));
 let form='<p>Die Kontaktfunktion ist in dieser Vorschau deaktiviert.</p>';
 const intake=brief.contact?.intake;
 if(intake){
  const tag=markForm('<form id="mos-anfrage" class="bc-form">',intake,intake.offerHint??('angebot:'+brief.slug).slice(0,80));
  form='<p>Anfrage an MASCHINE OS zum Webseitenentwurf, keine Buchung beim dargestellten Unternehmen. Bitte keine sensiblen personenbezogenen Daten eingeben.</p>'+wireForms(tag+'<label>Name<input name="name" autocomplete="name" required maxlength="120"></label><label>E-Mail<input type="email" name="email" autocomplete="email" required maxlength="254"></label><label>Nachricht<textarea name="message" rows="5" minlength="10" required></textarea></label><button type="submit">Anfrage senden</button></form>',{copy:copyFor(brief.lang),privacyUrl:intake.privacyUrl,problems,key:base.id+'#mos-kontakt'});
 }
 if(concept)add('mos-briefing','inhalt','Für die Kundenversion zu bestätigen',cards(p.required),false);
 add('mos-kontakt','kontakt',cta,form);
 const fg=contrast(theme.accent,theme.paper)>contrast(theme.accent,theme.ink)?theme.paper:theme.ink;
 const css='<style data-8b-part="mos-branch-content">:root{--paper:'+theme.paper+';--ink:'+theme.ink+';--accent:'+theme.accent+';--button-ink:'+fg+';--body:'+base.vars[base.fonts.body]+';--display:'+base.vars[base.fonts.display]+'}'+STYLE+'</style>';
 const html=[head,css,intake?INTAKE_CSS:'','</head><body>',
  '<header class="bc-header"><a class="bc-brand" href="#'+esc(heroId)+'">'+esc(brief.business.name)+'</a><nav aria-label="Seitennavigation">'+nav.join('')+'</nav></header>',
  '<main id="main"><section class="bc-hero" id="'+esc(heroId)+'"><div><p class="bc-note">'+esc(brief.mode==='angebot'?'Webseitenentwurf für '+brief.offer.for:'Branchenentwurf · '+p.label)+'</p><h1>'+esc(d.hero.headline)+'</h1><p>'+esc(d.hero.subheadline)+'</p><a class="bc-button" href="#mos-kontakt">'+esc(cta)+'</a></div>'+media+'</section>',
  ...main,'</main><footer><span>'+esc(brief.business.name)+'</span><a data-8b-credit href="https://8b.com/">Design: 8B</a></footer>',
  intake?intakeScript(copyFor(brief.lang)):'',brief.mode==='angebot'?offerParts(brief):'','</body></html>'].join('\n').replaceAll('../../fonts/',assetBase+'fonts/');
 return {html,report:{slug:brief.slug,mode:brief.mode,base:base.id,theme,sections,form:intake?'inquiry-intake':'demo',texts:{total:4+Number(Boolean(d.problem))+Number(Boolean(d.solution))+d.benefits.length+d.how_it_works.length+2*d.faq.length,demo:0},open:problems,warnings:[],questionnaire:{facts:p.required.map(topic=>({template:base.id,topic,sections:[]})),texts:[],photos:img?[{section:base.id+'#'+heroId,slot:'i1',demo:img,own:null}]:[],open:problems},...(brief.offer?{offer:brief.offer}:{})}};
}
const STYLE=`
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--paper);color:var(--ink);font-family:var(--body,system-ui),system-ui,sans-serif;line-height:1.55}a{color:inherit}a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,summary:focus-visible{outline:2px solid currentColor;outline-offset:4px}h1,h2{font-family:var(--display,system-ui),system-ui,sans-serif;line-height:1.07;letter-spacing:-.04em;margin:0 0 .45em;overflow-wrap:anywhere}h1{font-size:clamp(2.5rem,6.6vw,6.2rem)}h2{font-size:clamp(1.75rem,4vw,3.8rem)}p{max-width:65ch}button,input,textarea{font:inherit}.bc-header,footer{display:flex;align-items:center;justify-content:space-between;gap:1.2rem;padding:1.1rem clamp(1.2rem,5vw,5rem);border-bottom:1px solid currentColor;flex-wrap:wrap}.bc-brand{font-weight:750;text-decoration:none}.bc-header nav{display:flex;gap:1rem;flex-wrap:wrap;font-size:.875rem}.bc-header nav a{text-decoration:none}.bc-header nav a:hover{text-decoration:underline}.bc-hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,25rem),1fr));align-items:center;gap:clamp(1.5rem,4vw,4.5rem);padding:clamp(3rem,9vw,9rem) clamp(1.2rem,5vw,5rem);min-height:60vh}.bc-hero p{font-size:clamp(1rem,1.7vw,1.35rem)}.bc-note{font-size:.875rem!important;border-bottom:1px solid currentColor;padding-bottom:.6rem;letter-spacing:.06em}.bc-hero figure{margin:0}.bc-hero img{width:100%;height:auto;max-height:68vh;object-fit:cover;display:block}.bc-hero figcaption{font-size:.75rem;margin-top:.4rem}.bc-button,.bc-form button{display:inline-block;background:var(--accent);color:var(--button-ink);padding:.9rem 1.4rem;border:0;text-decoration:none;font-weight:700;cursor:pointer}.bc-section{padding:clamp(2.5rem,6vw,6rem) clamp(1.2rem,5vw,5rem);border-top:1px solid currentColor}.bc-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:1rem;list-style-position:inside;margin:2rem 0 0;padding:0}.bc-cards li{padding:1.4rem;border:1px solid currentColor;font-size:clamp(1rem,2vw,1.35rem);overflow-wrap:anywhere}.bc-section details{max-width:70ch;border-bottom:1px solid currentColor;padding:1rem 0}.bc-section summary{cursor:pointer;font-weight:700}.bc-form{display:grid;gap:1rem;max-width:38rem}.bc-form label:not(.mos-consent){display:grid;gap:.3rem}.bc-form input:not([type=checkbox]),.bc-form textarea{width:100%;border:1px solid currentColor;padding:.75rem;background:var(--paper);color:var(--ink)}footer{font-size:.875rem;border-top:1px solid currentColor;border-bottom:0}@media(max-width:600px){.bc-header nav{gap:.65rem}.bc-hero{min-height:0}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
`;
