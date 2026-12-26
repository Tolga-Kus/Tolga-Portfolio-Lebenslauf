// Candidate-only recipe catalog. Deterministic definitions; no network, native executor, or effects.
// Scenario rows describe data an operator must supply; they are not claims about any company.
const SCENARIO_ROWS=`
warehouse|inbound|Wareneingang|Artikelliste, Soll/Ist, Schäden|Abweichungen je Lieferung
warehouse|outbound|Versand|Pickliste, Packstatus, Versandfenster|Zeit bis Versandbereit
warehouse|returns|Retouren|Rückgabegrund, Artikelzustand|Bearbeitungszeit pro Retoure
warehouse|stocktake|Inventur|Bestandsliste, Zählung, Differenzen|Differenzquote
warehouse|dock|Rampenplanung|Zeitfenster, Fahrzeugkapazität|Wartezeit je Rampe
warehouse|picking|Kommissionierung|Positionen, Wege, Priorität|Pickfehler je Auftrag
warehouse|shift|Schichtübergabe|Offene Aufgaben, Zuständigkeiten|Offene Übergabepunkte
warehouse|supplier|Lieferantenprüfung|Liefertermine, Fehlmengen|Termintreue
warehouse|replenish|Nachschubplanung|Verbrauch, Mindestbestand|Fehlbestände
warehouse|transport|Transportdisposition|Aufträge, Zeitfenster, Kapazität|Verspätungen
commerce|catalog|Produktkatalog|SKU, Preis, Varianten|Vollständige Produktdaten
commerce|checkout|Warenkorbprüfung|Testwarenkorb, Preisregeln|Fehler im Testcheckout
commerce|listing|Marktplatzlisting|Produktdaten, Rechte, Kanal|Freigegebene Listingeinträge
commerce|returns|Online-Retouren|Rückgabegründe, Zustände|Retourenzeit
commerce|margin|Sortimentsmarge|Nettopreis, variable Kosten|Deckungsbeitrag
commerce|stock|Shopbestände|SKU, Lagerbestand|Ungeklärte Abweichungen
commerce|launch|Launch eines Testprodukts|Produktbriefing, Zielgruppe|Abnahmequote im Test
commerce|support|Shop-Kundenanfrage|Anonymisierte Frage, Richtlinie|Antwortbereitstellung
commerce|seo|Produktauffindbarkeit|Suchfragen, Produktbeschreibung|Vollständige Suchantworten
commerce|supplier|Lieferantenangebot|Konditionen, Lieferzeiten|Geprüfte Angebote
agency|brief|Agenturbriefing|Leistungsumfang, Zielgruppe, Medienrechte|Offene Briefingpunkte
agency|portfolio|Portfolioauftritt|Arbeitsproben, Freigaben|Geprüfte Referenzen
agency|proposal|Angebotsvorbereitung|Briefing, Aufwand, Preisannahme|Angebotsvollständigkeit
agency|production|Projektproduktion|Aufgaben, Material, Abnahme|Offene Arbeitspakete
agency|design|Designsystem|Komponenten, Rechte, Kriterien|Komponentenabdeckung
agency|seo|SEO-Audit|Eigene URLs, Inhalte, Prüfkriterien|Offene Befunde
agency|video|Videoproduktion|Skript, Medienrechte, Ziel|Abgenommene Entwürfe
agency|analytics|Kampagnenauswertung|Aggregierte Metriken, Zeitraum|Verifizierte Kennzahlen
agency|handoff|Kundenübergabe|Lieferumfang, offene Punkte|Geprüfte Übergabepunkte
agency|retainer|Laufende Betreuung|Arbeitsliste, Vereinbarung, Kapazität|Offene Betreuungsaufgaben
trade|roof|Dachdecker-Anfrage|Maße, Wunschleistung, Termin|Vollständige Anfrage
trade|paint|Malerbetrieb|Fläche, Schutzbedarf, Farbe|Offene Kalkulationspositionen
trade|electric|Elektrobetrieb|Leistungsbeschreibung, Fachprüfung|Prüfstatus
trade|plumbing|Sanitärbetrieb|Auftragsart, Termin, Material|Dispositionstreue
trade|carpentry|Tischlerei|Maße, Material, Zeichnung|Offene Maßprüfungen
trade|gardening|Gartenpflege|Fläche, Pflegewunsch, Saison|Offene Einsatztermine
trade|building|Bauprojekt|Bauabschnitte, Abnahmeplan|Offene Meilensteine
trade|cleaning|Gebäudereinigung|Fläche, Intervall, Leistungsprofil|Geprüfte Leistungspositionen
trade|repair|Reparaturservice|Fehlerbild, Teile, Freigaben|Diagnose-Durchlaufzeit
trade|maintenance|Wartungsbetrieb|Geräteliste, Intervalle, Prüfstatus|Fällige Wartung
local|salon|Friseursalon|Leistungen, Testtermine, Öffnungszeiten|Termin-Anfragequote
local|beauty|Kosmetikstudio|Leistungen, Kapazität, Medienrechte|Abnahme der Leistungsdarstellung
local|restaurant|Restaurant|Speisekarte, Testreservierung|Vollständige Menüinformationen
local|bakery|Bäckerei|Sortiment, Abholfenster|Verfügbare Produktinformationen
local|gym|Fitnessstudio|Kurse, Zeiten, Probetraining|Geprüfte Kursangebote
local|driving|Fahrschule|Kurse, Testtermine, Voraussetzungen|Vollständige Kursanfrage
local|auto|Autopflege|Pakete, Testtermine|Vollständige Serviceanfrage
local|photo|Fotostudio|Pakete, Nutzungsrechte, Zeitfenster|Offene Rechteprüfungen
local|event|Veranstaltungsservice|Leistung, Termin, Kapazität|Vollständige Projektanfragen
local|retail|Einzelhandel|Sortiment, Öffnungszeiten, Angebote|Aktuelle Angebotsdaten
learning|adult|Erwachsenenbildung|Eigene Lerninhalte, Lernziele|Aufgabenabschluss
learning|coding|Programmierkurs|Übungsziele, eigene Aufgaben|Bestandene Übungsprüfungen
learning|logistics|Logistiktraining|Synthetische Lagerfälle, Lernziele|Gelöste Fälle
learning|design|Designworkshop|Eigene Beispiele, Feedbackkriterien|Geprüfte Entwürfe
learning|language|Sprachkurs|Niveaustufe, eigene Übungen|Erledigte Übungen
learning|career|Bewerbungstraining|Beispielprofile, Ziele|Vollständige Übung
learning|youth|Jugendwerkstatt|Anonyme Lernmission, Aufsicht|Anonymer Aufgabenabschluss
learning|teacher|Dozentenmaterial|Eigene Materialien, Lernziel|Abgedeckte Lernziele
learning|quiz|Quizentwicklung|Eigene Fragen, Musterlösung|Korrekte Lösungen
learning|onboarding|Lernplattform-Einstieg|Eigene Aufgaben, Rollenmodell|Abgeschlossene Einführung
office|inquiry|Anfrageeingang|Anonymisierte Anfrage, Kategorie|Bearbeitungszeit
office|documents|Dokumentprüfung|Synthetische Belege, Prüfliste|Offene Belegprüfungen
office|calendar|Terminabgleich|Testkalender, Zeitfenster|Konflikte im Testplan
office|crm|CRM-Pipeline|Synthetische Vorgänge, Phase|Offenes Pipelinevolumen
office|handoff|Projektübergabe|Aufgabenliste, Abnahmekriterien|Offene Übergabepunkte
office|knowledge|Wissensbasis|Eigene Texte, Versionen|Fehlende Dokumentation
office|procurement|Beschaffungsvorbereitung|Angebotsdaten, Prüfkriterien|Offene Einkaufsprüfungen
office|finance|Budgetplanung|Synthetische Kostenannahmen, Zeitraum|Abweichung vom Plan
office|report|Monatsreport|Aggregierte Daten, Quellen|Ungeklärte Kennzahlen
office|access|Zugangsprüfung|Rollenliste, Antragsstatus|Offene Berechtigungsprüfungen
clinic|admissions|Praxis-Anmeldung|Synthetische Terminarten, Kapazität|Wartezeit im Test
clinic|schedule|Praxis-Terminplanung|Anonyme Testfenster, Personalbedarf|Terminkonflikte
clinic|equipment|Geräteverwaltung|Geräteliste, Wartungsstatus|Fällige Prüfungen
clinic|room|Raumbelegung|Raumplan, Testbelegung|Konflikte
clinic|materials|Materiallogistik|Artikel, Bestand, Verbrauch|Fehlbestände
clinic|training|Praxis-Schulung|Eigene nichtmedizinische Übungen|Aufgabenabschluss
clinic|billing|Verwaltungsprüfung|Synthetische Belegmetadaten|Offene Formalprüfungen
clinic|forms|Formularablauf|Fiktives Formular, Pflichtfelder|Fehlende Felder
clinic|quality|Organisations-QM|Nichtmedizinische Prüfpunkte|Offene QM-Maßnahmen
clinic|handoff|Administrative Schichtübergabe|Anonyme Organisationsaufgaben|Offene Übergaben
industry|assembly|Montageplanung|Stückliste, Arbeitsplan|Offene Montagepunkte
industry|quality|Qualitätsprüfung|Synthetische Messwerte, Grenzwerte|Abweichungsquote
industry|maintenance|Anlagenwartung|Geräteliste, Intervalle|Fällige Wartung
industry|capacity|Kapazitätsplanung|Auftragslast, Testkapazität|Kapazitätslücke
industry|parts|Ersatzteilplanung|Teileliste, Bestand|Fehlteile
industry|handoff|Produktionsübergabe|Schichtstatus, Arbeitsliste|Offene Übergaben
industry|scrap|Ausschussanalyse|Aggregierte Fehlgründe, Mengen|Ausschussquote
industry|supplier|Lieferqualität|Fiktive Prüfberichte, Lieferstatus|Abweichungen
industry|packaging|Verpackungsprüfung|Verpackungsart, Sollkriterien|Offene Prüfungen
industry|documentation|Arbeitsdokumentation|Eigene SOPs, Versionen|Fehlende Prozessnachweise
software|bug|Fehlertriage|Repro-Schritte, Testbeleg|Reproduzierbare Fehler
software|release|Releaseprüfung|Commit, Testmatrix, Changelog|Offene Release-Gates
software|integration|Integrationsprüfung|Schema, Mock-Endpunkt, Erwartungen|Vertragsfehler
software|security|Sicherheitsprüfung|Autorisierte Testkonfiguration, Befunde|Offene Befunde
software|performance|Performance-Test|Eigene Testseite, Messkriterien|Messwertabweichung
software|support|Support-Runbook|Fiktive Tickets, Diagnoseweg|Offene Diagnosepunkte
software|data|Datenqualität|Testdatensatz, Schema|Ungültige Datensätze
software|design|Frontend-Abnahme|Eigene UI, Prüfkriterien|Fehlgeschlagene Browserprüfungen
software|backup|Wiederherstellungsprobe|Isolierte Testkopie, Rücksicherungsplan|Geprüfte Restore-Schritte
software|monitor|Dienstzustand|Autorisierte Statusdaten, Zeitstempel|Fehlende Lebenszeichen
`.trim().split('\n').map(line=>{const [domain,key,label,input,metric]=line.split('|');return {id:domain+'-'+key,domain,label,input,metric};});
// Category constraints prevent absurd and high-risk combinations. No medical,
// legal, regulated, minor-targeted commercial decisions or production controls.
const COMMERCIAL=['commerce','agency','trade','local','software'];
const OPERATIONAL=['warehouse','commerce','agency','trade','local','learning','office','clinic','industry','software'];
const OUTCOME_ROWS=[
 ['process','Prozessoptimierung','automation.workflow_draft.generate','workflow_draft','Ablauf, Verantwortliche, messbarer Engpass',OPERATIONAL],
 ['website','Landingpage','landing_page.draft.generate','landing_draft','Leistungsbriefing und Abnahmekriterien',COMMERCIAL],
 ['funnel','Funnel-Konzept','funnel.draft.generate','funnel_draft','Zielgruppe, gewünschter nächster Schritt',COMMERCIAL],
 ['service','Dienstleistungsangebot','product.offer_draft.generate','offer_draft','Umfang, Preisannahme und Gültigkeit',COMMERCIAL],
 ['product','Digitales Produkt','product.offer_draft.generate','product_draft','Eigener Inhalt, Nutzungsrechte, Preisannahme',['commerce','agency','learning','software']],
 ['outreach','Kontaktangebot','outreach.draft.generate','outreach_draft','Erlaubter Kontaktbezug, Empfängerprüfung, Fakten',COMMERCIAL],
 ['social','Social-Media-Entwurf','instagram.post_draft.generate','social_draft','Kanalziel, Rechte, keine personenbezogenen Daten',COMMERCIAL],
 ['video','Video-Briefing','video.job_draft.generate','video_draft','Skript, Medienrechte, Format',COMMERCIAL],
 ['image','Visual-Briefing','image.job_draft.generate','image_draft','Bildziel, Rechte, Format',COMMERCIAL],
 ['training','Schulungsmaterial','automation.workflow_draft.generate','learning_draft','Eigene Inhalte, Übungen, Bewertungsrubrik',OPERATIONAL],
 ['audit','Interner Prüflauf','automation.workflow_draft.generate','audit_draft','Autorisierter Prüfumfang, Checkliste',OPERATIONAL],
 ['forecast','Kapazitätsschätzung',null,'forecast_draft','Annahmen, Zeitraum, Unsicherheit',['warehouse','commerce','office','industry','trade','local','agency','software']],
 ['inventory','Bestandsabgleich',null,'inventory_draft','Soll/Ist, Einheiten, Differenzregeln',['warehouse','commerce','trade','local','clinic','industry']],
 ['scheduling','Planungsvorschlag','automation.workflow_draft.generate','schedule_draft','Kapazität, Zeitscheiben, Konfliktregeln',OPERATIONAL],
 ['onboarding','Einstiegscheckliste','automation.workflow_draft.generate','onboarding_draft','Rollen, Einweisung, offene Zugänge',OPERATIONAL],
 ['quality','Qualitätsabnahme','automation.workflow_draft.generate','acceptance_draft','Sollkriterien, Prüfnachweise, offene Fehler',OPERATIONAL],
 ['reporting','Auswertungsentwurf',null,'report_draft','Quellen, Stichtag, Definitionen',OPERATIONAL],
 ['budget','Budgetplanung',null,'budget_draft','Kostenannahmen, Zeitraum, keine Zahlung',['warehouse','commerce','office','agency','trade','local','industry','software']],
 ['support','Antwortvorbereitung','outreach.draft.generate','response_draft','Anonymisierte Frage, Antwortenprüfung',['commerce','agency','trade','local','office','software']],
 ['retention','Betreuungsplan','outreach.draft.generate','retention_draft','Erlaubter Kundenbezug, Betreuungskriterien',COMMERCIAL]
].map(([id,label,capability,artifact,precondition,domains])=>({id,label,capability,artifact,precondition,domains}));
// Different strategy = different trigger and checkpoint type. These are plans,
// not scheduled tasks, webhook registrations, automatic repairs or live routes.
const STRATEGY_ROWS=[
 {id:'review',label:'Einzelfall mit Freigabe',trigger:'manual_input',checkpoint:'single_input_snapshot',precondition:'Ein konkreter, autorisierter Testfall',evidence:'Sichtprüfung des Einzelfalls',maxRetries:1},
 {id:'batch',label:'Begrenzte Stapelprüfung',trigger:'bounded_batch',checkpoint:'batch_manifest',precondition:'Maximal 20 synthetische Datensätze; keine echte Massenkommunikation',evidence:'Einzelergebnisse und Fehlerliste je Datensatz',maxRetries:2},
 {id:'event',label:'Ereignisbezogener Entwurfsplan',trigger:'simulated_event',checkpoint:'event_snapshot',precondition:'Eindeutige simulierte Ereignis-ID; keine Webhook-Anmeldung',evidence:'Duplikatkontrolle der Ereignis-ID',maxRetries:1},
 {id:'schedule',label:'Intervall-Prüfplan',trigger:'simulated_schedule',checkpoint:'schedule_snapshot',precondition:'Testzeitfenster, Höchstlaufzahl; kein echter Scheduler',evidence:'Abgleich von Laufzeitfenster und vorherigem Stand',maxRetries:1},
 {id:'recovery',label:'Kontrollierter Wiederanlauf',trigger:'local_fixture_failure',checkpoint:'recovery_snapshot',precondition:'Nachgestellter Fehler mit isoliertem Rückweg',evidence:'Vorher-/Nachher-Prüfung und Rücksetzpunkt',maxRetries:2}
];
const deepFreeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.freeze(x);for(const v of Object.values(x))deepFreeze(v);}return x;};
export const SCENARIOS=deepFreeze(SCENARIO_ROWS);
export const OUTCOMES=deepFreeze(OUTCOME_ROWS);
export const STRATEGIES=deepFreeze(STRATEGY_ROWS);
const subst=(id,kind,dependsOn,inputType,outputType,requiredEvidence,capability=null,maxRetries=0,effect='none')=>({id,kind,dependsOn,inputType,outputType,requiredEvidence,capability,effect,healing:{maxRetries,retryOnly:'transient_local_only',validation:'manual_review',permission:'stop_and_review',external:'never_retry'}});
function makeRecipe(s,o,t){
 const reasons=[];
 if(!o.domains.includes(s.domain))reasons.push('Ziel '+o.label+' ist für dieses Szenario nicht ohne weitere fachliche Ausarbeitung geeignet.');
 if(s.id==='learning-youth'&&['product','support','outreach','social','video','image','retention','funnel','website'].includes(o.id))reasons.push('Schutz Minderjähriger: kein direkter Marketing- oder Kontaktprozess.');
 if(s.domain==='clinic'&&['batch','event','schedule'].includes(t.id))reasons.push('Sensible Umgebung: nur isolierter Einzelfall oder Wiederanlauf mit synthetischen Daten.');
 if(['outreach','retention','support'].includes(o.id)&&t.id==='batch')reasons.push('Kontaktentwürfe nicht als automatisierte Stapelkommunikation behandeln.');
 if(['budget','forecast'].includes(o.id)&&t.id==='event')reasons.push('Finanzielle Planung nicht von ungeprüftem Ereignis auslösen.');
 const stages=[
  subst('input','capture',[],null,'scenario_input',[s.input,t.precondition]),
  subst('validate','validate',['input'],'scenario_input','validated_input',['Synthetische oder ausdrücklich erlaubte Daten',o.precondition]),
  subst('checkpoint','checkpoint',['validate'],'validated_input',t.checkpoint,[t.evidence]),
  subst('draft','draft',['checkpoint'],t.checkpoint,o.artifact,['Entwurfsinhalt vollständig; keine Ausführung',s.metric],o.capability,t.maxRetries),
  subst('quality','validate',['draft'],o.artifact,'review_evidence',['Prüfergebnis, Abweichungen, Quellversion',t.evidence]),
  subst('review','manual_gate',['quality'],'review_evidence','manual_review_required',['Operator prüft Inhalt, Rechte, Kosten, Wirkung und mögliche Freigabe separat']),
  subst('export','local_export',['review'],'manual_review_required','local_review_packet',['Entwurfsdaten und offene Nachweise; kein Autorisierungsnachweis']),
  subst('external','external_placeholder',['export'],'local_review_packet',null,['Separater nativer Ausführungsvertrag, frische Freigabe und tatsächlicher Live-Nachweis nötig'],null,0,'external_action_not_implemented')
 ];
 return {schemaVersion:1,id:'MOS-CAT-'+s.id+'--'+o.id+'--'+t.id,scenario:s,outcome:o,strategy:t,eligibility:reasons.length?'blocked':'candidate',blockedReasons:reasons,
  nativeStatus:'not_verified',capabilityStatus:o.capability?'declared_draft_id_not_live_verified':'local_concept_no_native_mapping',
  authority:'none',executionAuthorized:false,externalEffect:false,stages};
}
const ids=new Map();
export function catalog(){if(!ids.size)for(const s of SCENARIOS)for(const o of OUTCOMES)for(const t of STRATEGIES){const r=deepFreeze(makeRecipe(s,o,t));ids.set(r.id,r);}return [...ids.values()];}
export function findRecipe(id){catalog();return typeof id==='string'?ids.get(id)||null:null;}
export function summarize(rows=catalog()){
 return {total:rows.length,eligible:rows.filter(r=>r.eligibility==='candidate').length,blocked:rows.filter(r=>r.eligibility==='blocked').length,nativeVerified:0};
}
export function validateRecipe(r){
 try{
  if(!r||typeof r!=='object')return false;
  const exact=findRecipe(r.id);if(!exact)return false;
  // Regenerate exact recipe, rather than trusting imported claims or edited gates.
  if(JSON.stringify(r)!==JSON.stringify(exact))return false;
  const prior=new Map();
  for(const s of r.stages){
   if(prior.has(s.id)||!s.requiredEvidence.length||s.dependsOn.some(id=>!prior.has(id)))return false;
   if(s.dependsOn.length&&s.dependsOn.some(id=>prior.get(id).outputType!==s.inputType))return false;
   if(!Number.isInteger(s.healing.maxRetries)||s.healing.maxRetries<0||s.healing.maxRetries>2)return false;
   if(s.kind!=='draft'&&s.healing.maxRetries!==0)return false;prior.set(s.id,s);
  }
  return r.stages.some(s=>s.kind==='manual_gate')&&r.stages.at(-1).effect==='external_action_not_implemented'&&r.nativeStatus==='not_verified'&&r.authority==='none'&&!r.executionAuthorized&&!r.externalEffect;
 }catch{return false;}
}
const FILTERS=['query','domain','outcome','strategy','status','limit','offset'];
export function searchRecipes(opts={}){
 if(!opts||Array.isArray(opts)||typeof opts!=='object'||Object.keys(opts).some(k=>!FILTERS.includes(k)))throw Error('Filter ungültig.');
 const {query='',domain='',outcome='',strategy='',status='',limit=20,offset=0}=opts;
 if(typeof query!=='string'||query.length>150||!['',...SCENARIOS.map(s=>s.domain)].includes(domain)||!['',...OUTCOMES.map(o=>o.id)].includes(outcome)||!['',...STRATEGIES.map(t=>t.id)].includes(strategy)||!['','candidate','blocked'].includes(status)||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000)throw Error('Filter ungültig.');
 const needle=query.trim().toLocaleLowerCase('de');
 const rows=catalog().filter(r=>(!domain||r.scenario.domain===domain)&&(!outcome||r.outcome.id===outcome)&&(!strategy||r.strategy.id===strategy)&&(!status||r.eligibility===status)&&(!needle||[r.id,r.scenario.label,r.scenario.input,r.outcome.label,r.strategy.label].some(v=>v.toLocaleLowerCase('de').includes(needle))));
 return {total:rows.length,offset,limit,items:rows.slice(offset,offset+limit)};
}
export function healingDecision(recipe,stageId,failure,attempt){
 const stop={action:'stop_and_review',executionAuthorized:false,externalEffect:false};
 if(!validateRecipe(recipe)||recipe.eligibility!=='candidate'||!Number.isInteger(attempt)||attempt<0)return stop;
 const stage=recipe.stages.find(s=>s.id===stageId);if(!stage||stage.kind!=='draft')return stop;
 if(failure==='validation')return {...stop,action:'manual_review'};
 if(failure==='transient'&&attempt<stage.healing.maxRetries)return {...stop,action:'retry_local_draft',attempt:attempt+1,requiresSameInputVersion:true};
 return stop;
}

// Cross-recipe review suggestions, never an execution graph or automatic transfer.
// The next scenario must be briefed again; upstream output cannot confer authority.
const NEXT={
 process:['audit','quality','reporting','training'],website:['quality','funnel','reporting'],funnel:['quality','product','reporting'],service:['quality','onboarding','budget'],product:['quality','website','budget'],
 outreach:['quality','support','onboarding'],social:['quality','video','reporting'],video:['quality','social','reporting'],image:['quality','website','video'],training:['quality','onboarding','reporting'],
 audit:['process','quality','reporting'],forecast:['budget','scheduling','reporting'],inventory:['quality','process','reporting'],scheduling:['quality','onboarding','reporting'],onboarding:['training','quality','reporting'],
 quality:['process','reporting','audit'],reporting:['process','audit','budget'],budget:['forecast','reporting','audit'],support:['quality','process','retention'],retention:['support','quality','reporting']
};
export function relatedRecipes(id){
 const r=findRecipe(id);if(!r||r.eligibility!=='candidate')return [];
 return (NEXT[r.outcome.id]||[]).flatMap(outcome=>{
  const target=findRecipe('MOS-CAT-'+r.scenario.id+'--'+outcome+'--'+r.strategy.id);
  if(!target||target.eligibility!=='candidate')return [];
  return [{targetId:target.id,targetLabel:target.outcome.label,sourceArtifact:r.outcome.artifact,targetInputType:'scenario_input',transferMode:'manual_rebrief',
   requirement:'Entwurf als Referenz prüfen; neue Eingabedaten, Zweck und Freigabe separat festlegen.',executionAuthorized:false,externalEffect:false}];
 });
}

// Explicit local-program mapping only for the reviewed, exact single-case recipes.
// A link opens a local guided substep, never verifies/executes the entire catalog recipe.
const LOCAL_TEMPLATES=Object.freeze({
 'MOS-CAT-warehouse-inbound--process--review':{goal:'delivery',label:'Wareneingang prüfen',scope:'Lieferkennzahlen als erster lokaler Prüfschritt, keine vollständige Prozessumstellung.'},
 'MOS-CAT-commerce-margin--reporting--review':{goal:'earnings',label:'Ertrag berechnen',scope:'Ertrag aus Beispielpreisen und Kosten, kein Geschäftsbericht oder Ist-Umsatz.'},
 'MOS-CAT-office-inquiry--process--review':{goal:'savings',label:'Automatisierung bewerten',scope:'Rechnerischer Zeitwert aus eigenen Annahmen, keine gemessene Einsparung oder tatsächliche Automatisierung.'},
 'MOS-CAT-warehouse-shift--process--review':{goal:'handover',label:'Schicht und Abweichungen prüfen',scope:'Eine synthetische Übergabeaufgabe und Mengenprüfung, keine Buchung oder vollständige Schichtdisposition.'},
 'MOS-CAT-warehouse-returns--inventory--review':{goal:'handover',label:'Schicht und Abweichungen prüfen',scope:'Lokaler Mengenabgleich für einen Testfall, keine Bestandsbuchung oder Rückzahlung.'}
});
export function localTemplateForRecipe(id){
 const r=findRecipe(id);if(!r||r.eligibility!=='candidate'||!Object.hasOwn(LOCAL_TEMPLATES,id))return null;
 const template=LOCAL_TEMPLATES[id];return {...template,href:'./automation-studio.html?goal='+template.goal,executionAuthorized:false,externalEffect:false,nativeStatus:'not_verified'};
}
