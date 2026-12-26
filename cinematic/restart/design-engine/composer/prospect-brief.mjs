// Prospect Studio — local, evidence-labelled independent concepts; no publishing, payment, contact or storage.
import {mixedPreview} from './jarvis-design-selection.mjs';
import {branchProfile} from './branch-content.mjs';
import {validateDraft} from './draft-contract.mjs';
import {esc} from './template.mjs';
import {commerceSource,renderCommerceProspect} from './commerce-prospect.mjs';
const types=Object.freeze({undertone:'Friseur',fellgate:'Kanzlei',ashlar:'Bau & Handwerk',murmur:'Logistik / Software & KI',sillage:'Kreativagentur',onda:'Designstudio',hwaro:'Gastronomie',glaze:'Nagelstudio',pipit:'Logopädie',footnote:'Podologie',merge:'Fahrschule','two-buckets':'Autopflege','isle-thorne':'E-Commerce / Produktkatalog'});
export const prospectTemplates=types;
// A gallery handoff contains only a known native template ID. It creates a
// clearly fictional starting brief; no customer facts, approval or network work.
export function galleryProspectBrief(search){
 if(typeof search!=='string'||search.length>64||!/^\?template=[a-z0-9-]{1,30}$/.test(search))return null;
 const params=new URLSearchParams(search);
 if(params.size!==1||!params.has('template'))return null;
 const template=params.get('template');
 if(!Object.hasOwn(types,template)||template==='isle-thorne')return null;
 const profile=branchProfile(template);
 return normalizeProspect({mode:'synthetic',template,name:'Muster '+profile.label,officialUrl:'',checkedOn:'',services:profile.benefits.map(label=>({label,sourceUrl:''}))});
}

// One selector/contract; keep 8B native registry and adapted sources honestly distinguished.
export function prospectDesignRegistry(registry){return {schemaVersion:1,templates:[...registry.templates.map(t=>({id:t.id,label:types[t.id],kind:'native-8b',source:t.source})),{id:'isle-thorne',label:types['isle-thorne'],kind:'mit-static-adapter',source:commerceSource}],interactionPolicy:{externalActions:false,publicationRequiresReview:true}};}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,ks)=>object(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const text=(value,n)=>typeof value==='string'&&value.trim()===value&&value.length>0&&value.length<=n&&!/[<>\u0000-\u001f\u007f]/.test(value);
const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(v+'T00:00Z').toISOString().slice(0,10)===v;
function source(value){
 if(!text(value,240))throw Error('Eine öffentliche HTTPS-Quellenadresse angeben.');
 let u;try{u=new URL(value)}catch{throw Error('Quellenadresse ungültig.')}
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||!u.hostname.includes('.')||/^(?:\d|localhost)/i.test(u.hostname)||/\.(?:local|test|invalid)$/i.test(u.hostname)||/%(?:0a|0d)/i.test(u.pathname))throw Error('Nur öffentliche HTTPS-Quellen ohne Zugangsdaten, Tracking oder Fragmente.');
 return u.href;
}
export function normalizeProspect(input){
 if(!keys(input,['mode','template','name','officialUrl','checkedOn','services'])||!['synthetic','public-source'].includes(input.mode)||!Object.hasOwn(types,input.template)||!text(input.name,80)||!Array.isArray(input.services)||input.services.length<1||input.services.length>4)throw Error('Name, Branche, Datenmodus und 1–4 Leistungen vollständig angeben.');
 const researched=input.mode==='public-source';
 if(!researched&&(input.officialUrl!==''||input.checkedOn!==''||!/^Muster(?:\s|[-])/i.test(input.name)))throw Error('Synthetische Firmennamen beginnen mit Muster; keine echten Quellen eintragen.');
 const url=researched?source(input.officialUrl):'';
 if(researched&&!validDay(input.checkedOn))throw Error('Prüfdatum für die öffentlichen Fakten angeben.');
 const services=input.services.map(v=>{
  if(!keys(v,['label','sourceUrl'])||!text(v.label,100))throw Error('Leistungstext prüfen (max. 100 Zeichen, kein HTML).');
  if(!researched&&v.sourceUrl!=='')throw Error('Synthetische Beispiele haben keine echten Quellen.');
  const raw=researched?source(v.sourceUrl):'';
  if(researched){const official=new URL(url).hostname.replace(/^www\./i,''),actual=new URL(raw).hostname.replace(/^www\./i,'');if(official!==actual)throw Error('Leistungsquelle muss zur angegebenen offiziellen Domain gehören.');}
  return {label:v.label,sourceUrl:raw};
 });
 if(new Set(services.map(v=>v.label.toLocaleLowerCase('de-DE'))).size!==services.length)throw Error('Doppelte Leistungen entfernen.');
 return {mode:input.mode,template:input.template,name:input.name,officialUrl:url,checkedOn:input.checkedOn,services};
}
export function prospectPackage(input,enhanceOffer=true){
 const facts=normalizeProspect(input),commerceTemplate=facts.template==='isle-thorne',commerce=commerceTemplate&&enhanceOffer,handwerk=facts.template==='ashlar'&&enhanceOffer,p=commerceTemplate?{required:['Produktdetails, Preis und Bestand prüfen','Rechte an Produktbildern freigeben','Shop-/Versand-/Zahlungssystem separat qualifizieren']}:branchProfile(facts.template),sample=facts.mode==='synthetic';
 // The commerce adapter has a real, local request cart. Name that demonstrated
 // capability in its own offer without claiming a deployed checkout or measured revenue.
 const draft=validateDraft({topic_title:facts.name,hero:{headline:facts.name,subheadline:sample?'Fiktives Branchenbeispiel · '+types[facts.template]+'.':'Individuelle Designstudie für '+facts.name+' · unabhängiger Entwurf, keine offizielle Website.'},
  problem:commerce?'Vorschlag für eine übersichtliche Produktauswahl und eine strukturierte unverbindliche Testanfrage.':handwerk?'Projektanfragen können unvollständig eintreffen. Der Entwurf zeigt, wie Gewerk und grober Umfang vor einer Rückfrage strukturiert werden könnten; der Nutzen ist im Pilot zu messen.':'Vorschlag für eine klarere Leistungsübersicht und einen nachvollziehbaren Kontaktweg.',
  solution:commerce?'Responsiver Produktkatalog mit lokalem Test-Anfragekorb: Produkte auswählen, Mengen zusammenstellen, Positionen entfernen und Testanfrage prüfen. Ziel sind klarere Produktanfragen; der wirtschaftliche Nutzen ist noch zu messen. Preise, Bestand, Versand, Zahlung und echter Kontakt bleiben bis zur separaten Freigabe offen.':handwerk?'Responsive Handwerksseite mit Leistungsübersicht und lokalem Beispiel-Anfrageweg: Leistung auswählen, ungefähren Umfang angeben und Foto-Platzhalter ansehen (kein Upload). Ziel sind besser vorbereitete Rückfragen; Aufmaß, Besichtigung, Angebot, Termin und tatsächliche Kontaktanbindung bleiben fachlich offen.':'Vorgeschlagen werden eine responsive Website, strukturierte Leistungen und ein später separat abzustimmender Anfrageprozess.',
  benefits:facts.services.map(v=>(sample?(commerce?'Testposition: ':'Beispiel: '):'Öffentlich recherchiert: ')+v.label),
  how_it_works:commerce?['Produkt aus dem Testsortiment auswählen','Menge im lokalen Test-Anfragekorb zusammenstellen oder Position entfernen','Testanfrage prüfen; Preis, Bestand und Liefertermin bleiben offen']:handwerk?['Leistung aus dem Briefing auswählen','Ungefähren Umfang als Testwert wählen und Foto-Platzhalter ansehen','Anfrageweg fachlich abnehmen; Rückmeldung, Besichtigung und Angebot separat abstimmen']:['Leistungsbereich auswählen','Anliegen vorab strukturieren','Kontaktweg nach Unternehmensfreigabe anschließen'],
  faq:[commerce?{question:'Ist das ein bestellbarer Shop?',answer:'Nein. Dies ist ein unabhängiger Designvorschlag mit lokalem Test-Anfragekorb, kein Live-Shop. Keine Bestellung, Zahlungsabwicklung, Speicherung oder Kontaktaufnahme. Produktdaten, Rechte, Preise, Bestand und Versand müssen separat geprüft werden.'}:handwerk?{question:'Wird daraus bereits ein verbindlicher Auftrag?',answer:'Nein. Dies ist eine unabhängige Bedienungsdemo mit Beispielwerten. Keine Buchung, kein Versand, kein Foto-Upload und kein verbindlicher Kostenvoranschlag. Aufmaß, Einsatzgebiet, Rechte, Preise und Termine sind separat zu prüfen.'}:{question:'Ist das die offizielle Unternehmenswebsite?',answer:'Nein. Dies ist ein unabhängiger Designvorschlag. Preise, Bewertungen, Team, Öffnungszeiten, Kontaktdaten und Buchungsbedingungen sind nicht bestätigt und werden nicht dargestellt.'}],
  cta:commerce?'Test-Anfragekorb ansehen':handwerk?'Projektanfrage ansehen':'Kontaktweg ansehen'});
 const offer={status:'proposal_not_sent',scope:commerce?['Responsiver Shop-Prototyp mit dokumentiertem Produktkatalog und eigenen abstrakten Motiven','Interaktiver lokaler Test-Anfragekorb mit Mengen, Entfernen und Vorprüfung','Fachliche Abnahme auf Desktop und Mobil; Shop, Versand, Zahlung und Kontakt erst separat anbinden']:handwerk?['Responsive Handwerksseite mit Leistungs- und Prozessdarstellung im gewählten Studio-Design','Lokaler Beispiel-Anfrageweg: Leistung und ungefährer Umfang, Foto-Platzhalter ohne Upload','Fachliche Abnahme auf Desktop und Mobil; Aufmaß, Rückmeldung und Kontaktanbindung separat vereinbaren']:['Responsive Website mit der gewählten Studio-Designsprache','Leistungsübersicht und klarer Anfrageweg','Fachliche Abnahme sowie spätere technische Anbindung nach separater Vereinbarung'],open:['Umfang und Preis individuell abstimmen','Rechte an eigenen Bildern und Markenmaterial bestätigen','Rechtliche Angaben, Kontaktweg und Veröffentlichung separat freigeben',...p.required],externalActions:false};
 return {schemaVersion:1,facts,draft,offer,reviewRequired:true,published:false};
}
export function renderProspect(input,registry,templates,assetBase='/design-engine/',enhanceOffer=true){
 const pkg=prospectPackage(input,enhanceOffer);if(pkg.facts.template==='isle-thorne')return renderCommerceProspect(pkg);const result=mixedPreview(pkg.draft,registry,templates,pkg.facts.template,assetBase);
 const f=pkg.facts,mode=f.mode==='synthetic'?'Fiktives Musterunternehmen · alle Leistungsangaben sind Beispiele.':'Öffentlich recherchierte Angaben · vom Bearbeiter zu prüfen · Quellenstand '+f.checkedOn+'. Keine Aussage zur Zustimmung des Unternehmens.';
 const facts='<section class="mos-prospect-sources" id="mos-quellen"><h2>Fakten und Vorschläge getrennt</h2><p>'+esc(mode)+'</p>'+(f.officialUrl?'<p>Quelle für Unternehmensname: '+esc(f.officialUrl)+'</p><ul>'+f.services.map(v=>'<li>'+esc(v.label)+' — '+esc(v.sourceUrl)+'</li>').join('')+'</ul>':'<p>Fiktive Leistungen, keine reale Kundenreferenz.</p>')+'<h3>Vorgeschlagener Pilot</h3><ul>'+pkg.offer.scope.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul><p>Preis und technische Umsetzung offen. Keine Anfrage oder Buchung wird ausgeführt.</p></section>';
 const mockSelect='<label>Leistung für den Test <select><option>Bitte wählen</option>'+f.services.map(v=>'<option>'+esc(v.label)+'</option>').join('')+'</select></label>';
 const extra=f.template==='undertone'?'<label>Fiktiver Wunschtermin <select><option>Beispiel Dienstag 10:00</option><option>Beispiel Donnerstag 14:30</option></select></label>':f.template==='ashlar'?'<label>Ungefährer Umfang (Beispiel) <select><option>Bis 50 m²</option><option>50–100 m²</option><option>Über 100 m²</option></select></label><p>Foto-Platzhalter – kein Upload.</p>':'<label>Beispiel-Anliegen <select><option>Erstberatung</option><option>Leistung anfragen</option></select></label>';
 const mock='<details class="mos-prospect-mock"><summary>Kontaktablauf mit Testwerten öffnen</summary><p>Nur Bedienungsdemo; keine realen Terminangebote und keine personenbezogenen Daten.</p>'+mockSelect+extra+'<p>Status: Nur Vorschau, keine Übermittlung.</p><button disabled type="button">Anfrage senden (deaktiviert)</button></details>';
 const art='<figure class="mos-prospect-art" aria-label="Abstraktes Designmotiv"><div aria-hidden="true"><span>MASCHINE OS</span><strong>DESIGN<br>STUDIE</strong></div><figcaption>Abstraktes eigenes Motiv. Keine Aufnahme des Unternehmens.</figcaption></figure>';
 const css='<style>.mos-prospect-banner{padding:.75rem clamp(1.2rem,5vw,5rem);border-bottom:1px solid currentColor;font-size:.875rem;font-weight:650}.mos-prospect-sources{padding:clamp(2rem,5vw,5rem);overflow-wrap:anywhere;border-top:1px solid currentColor}.mos-prospect-art>div{min-height:clamp(180px,30vw,420px);display:flex;flex-direction:column;justify-content:space-between;padding:clamp(1.2rem,4vw,3rem);background:repeating-linear-gradient(45deg,transparent 0 12px,var(--paper) 13px 15px),linear-gradient(120deg,var(--accent),var(--ink));border:1px solid currentColor;color:var(--button-ink)}.mos-prospect-art strong{font-size:clamp(1.8rem,5vw,4rem);line-height:1;letter-spacing:-.08em;background:var(--accent);padding:.5em;max-width:min-content}.mos-prospect-art span{background:var(--accent);padding:.5em;align-self:start}.mos-prospect-mock label{display:grid;gap:.45rem;margin:1rem 0}.mos-prospect-mock select,.mos-prospect-mock button{font:inherit;padding:.75rem;max-width:100%;border:1px solid currentColor;background:var(--paper);color:var(--ink)}.mos-prospect-mock button:disabled{opacity:.6;cursor:not-allowed}</style>';
 const strict='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src \'none\'; font-src https://maschine-os-portfolio-preview.onrender.com data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; object-src \'none\'">';
 let html=result.html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/i,strict)
  .replace('<body>','<body><aside class="mos-prospect-banner"><strong>Unabhängiger MASCHINE-OS-Prototyp · keine offizielle Unternehmenswebsite</strong> · '+esc(mode)+'</aside>')
  .replace('</head>',css+'</head>')
  .replace(/<figure>[\s\S]*?<\/figure>/i,art)
  .replace(/<a data-8b-credit[^>]*>[\s\S]*?<\/a>/i,'<span>Design-Grundlage: 8B</span>')
  .replace('Die Kontaktfunktion ist in dieser Vorschau deaktiviert.</p>','Die Kontaktfunktion ist in dieser Vorschau deaktiviert.</p>'+mock)
  .replace('</main>',facts+'</main>');
 if(!html.includes(art))html=html.replace('</div></section>','</div>'+art+'</section>');
 // Last defense. Only fragment navigation is permitted; no commercial forms or external image targets.
 if(/<(?:form|script|iframe|img|object|embed)\b/i.test(html)||/<a\b[^>]*\bhref="(?!#)/i.test(html))throw Error('Unerwartete externe Ressource oder Aktion im Preview; keine Freigabe.');
 const t=registry.templates.find(v=>v.id===f.template);return {...pkg,html,report:result.report,designSource:{registryVersion:registry.version,template:t.id,...t.source}};
}

import {render} from './render.mjs';
import {sectionMarkup} from './template.mjs';
// Actual pinned native composer, not the semantic branchContent rendering.
// Only reviewed sections are reused. Unknown copy never survives in a personalized demo.
const heroSlots={
 undertone:['T','D','C','F','S1','F','S2'],
 ashlar:['Bauen.','Planen.','Klar.','N','D','C','Projektskizze','01','Entwurf','Fakten und Vorschläge getrennt.','Abstimmung offen','Umfang offen','Termin offen'],
 sillage:['N','D','E','S','I','G','N','·','Designstudie','D','F'],
 onda:['D','C'],
 murmur:['T','D','C'],
 fellgate:['Klar.','Gut.','Geplant.','D','Fakten und Vorschläge getrennt.','Kontaktweg nach Freigabe.'],
 hwaro:['Designstudie','D','S1','Designentwurf','Abstimmung offen','C'],
 glaze:['T','D','C'],
 pipit:['T','D','C'],
 footnote:['D','C','S1','F','S2','F','S3','F'],
 merge:['T','D','C'],
 'two-buckets':['Klar.','Sauber.','D','C']
};
const extraScenes={undertone:['shades','cut'],ashlar:['services','process']};
const neutral=['Auswahl','Projektentwurf','Details offen','Abstimmung','Muster','Vorschau'];
const selectText=(f,i)=>f.services[i]?.label||'Weitere Angaben offen';
// Murmur's fixed 18 animated signal chips are possible workflow steps,
// not measured company signals. The note uses only the supplied service facts.
const murmurWorkflow=['Anfrage erfassen','Anliegen zuordnen','Daten prüfen','Rückfragen bündeln','Priorität abstimmen','Aufgaben verteilen','Status sichtbar machen','Freigabe einholen','Arbeit dokumentieren','Schnittstellen prüfen','Ausnahmen markieren','Ergebnis kontrollieren','Übergabe vorbereiten','Durchlaufzeit messen','Offene Punkte klären','Testfall abnehmen','Rückmeldung erfassen','Nächste Schritte planen'];
function murmurSlot(f,n){
 if(n===1)return f.name;
 if(n===2)return 'Unabhängige Designstudie: Leistungen übersichtlich vorstellen und Anfragen strukturiert vorbereiten. Keine offizielle Website.';
 if(n>=3&&n<=20)return murmurWorkflow[n-3];
 if(n===21)return 'Vorgeschlagener Ablauf';
 if(n===22)return 'Keine Live-Daten';
 if(n===23)return 'Von der Anfrage zur klaren Übergabe – als Vorschlag für '+f.name+'.';
 if(n>=24&&n<=26)return f.services[n-24]?.label??['Leistung auswählen','Anfrage fachlich prüfen','Freigabe separat einholen'][n-24];
 return ['Vorbereiten','Prüfen','Freigeben'][n-27]??'Vorschlag';
}
const murmurMobileStyle='<style data-mos-murmur-mobile-flow>#noise .noise__note,#noise .noise__lead,#noise .noise__title,#noise .noise__reasons{overflow-wrap:anywhere;min-width:0}#noise .noise__actions{flex-wrap:wrap}@media(max-width:760px){#noise{height:auto}#noise .noise__stage{position:relative;height:auto;min-height:0;overflow:visible}#noise .noise__field>li{animation:none;translate:none;rotate:none;scale:none;max-width:100%;white-space:normal;overflow-wrap:anywhere}#noise .noise__note{animation:none;scale:none;rotate:none}}@media(max-width:760px) and (prefers-reduced-motion:no-preference){@supports(animation-timeline:view()){#noise .noise__note{animation:mos-murmur-mobile-reveal linear both;animation-timeline:view();animation-range:entry 0% cover 25%}}}@keyframes mos-murmur-mobile-reveal{from{transform:translateY(25px);opacity:.45}to{transform:none;opacity:1}}</style>';
function personalizeMurmurScene(scenes){
 const list=/aria-label="Signals [^"]* read this week"/,note=`aria-label="This week's note"`,cta='<div class="noise__cta"></div>';
 if(!list.test(scenes)||!scenes.includes(note)||!scenes.includes(cta))throw Error('Murmur Prozessszene nicht eindeutig.');
 return scenes.replace(list,'aria-label="Vorgeschlagene Arbeitsschritte – keine Live-Daten"').replace(note,'aria-label="Beispielprozess – keine Live-Daten"')
  .replace(cta,'<div class="noise__cta"><a class="m-btn" href="#mos-kontakt">Anfrageablauf ausprobieren</a><a class="m-link" href="#mos-fakten">Leistungen ansehen</a></div>');
}

function premiumSlot(f,anchor,slot,hero,contact,enhanceServiceScenes){
 if(slot.startsWith('a'))return 'Eigenes abstraktes Designmotiv, kein Unternehmensfoto';
 const n=Number(slot.slice(1)),tr=(value)=>({T:f.name,N:f.name,D:'Unabhängige Designstudie: '+f.name+'. Leistungen aus dem Briefing, keine offizielle Website.',C:'Kontaktablauf ansehen',F:'Beispielgestaltung – keine bestätigte Zusage.',S1:selectText(f,0),S2:selectText(f,1),S3:selectText(f,2)})[value]??value;
 // Sillage's seven animated glyphs are literal lettering, not N/D placeholder tokens.
 if(anchor===hero&&f.template==='sillage'&&n>=2&&n<=8)return [...'DESIGN·'][n-2];
 if(enhanceServiceScenes&&anchor===hero&&f.template==='murmur')return murmurSlot(f,n);
 if(enhanceServiceScenes&&anchor===hero&&f.template==='merge')return mergeSlot(f,n);
 if(enhanceServiceScenes&&anchor===hero&&f.template==='footnote'&&n===1)return f.name;
 if(enhanceServiceScenes&&anchor===hero&&f.template==='onda'&&n===2)return 'Hallo';
 if(enhanceServiceScenes&&anchor===hero&&f.template==='hwaro'){if(n===2)return f.name;if(n===4)return 'Anfrageweg';if(n===5)return 'Test – keine Reservierung';}
 if(anchor===hero)return tr(heroSlots[f.template]?.[n-1]??neutral[(n-1)%neutral.length]);
 if(anchor===contact)return 'Kontaktweg ansehen';
 if(anchor==='shades'){if(n===1)return 'Leistungen im Überblick';if(n===2)return 'Öffentliche Fakten bzw. gekennzeichnete Testwerte.';const i=Math.floor((n-3)/4),k=(n-3)%4;return [i< f.services.length?'Leistung':'Offen',selectText(f,i),'Illustratives Motiv','Preis offen'][k]}
 if(anchor==='cut'){if(n<4)return ['','Ihr Anliegen.','Unser Vorschlag.','So könnte ein strukturierter Anfrageweg aussehen.'][n];return [selectText(f,Math.floor((n-4)/3)),'Nach Absprache','Beispiel der Leistungsdarstellung'][(n-4)%3]}
 if(anchor==='services'){if(n<5)return ['','Leistungsspektrum','02','Leistungen','Fakten aus dem Briefing; Rahmen und Preis offen.'][n];return [selectText(f,Math.floor((n-5)/4)),'Anfrage vorab strukturieren','Zeit offen','Preis offen'][(n-5)%4]}
 if(anchor==='process'){if(n<5)return ['','Vom Anliegen zum Auftrag','03','Vorgeschlagener Ablauf','Testdarstellung – keine verbindlichen Termine.'][n];const i=Math.floor((n-5)/4);return [String(i+1).padStart(2,'0'),['Anfrage','Prüfung','Besichtigung','Angebot','Freigabe'][i]??'Offen','Vorgeschlagener Prozessschritt','Offen'][(n-5)%4]}
 return neutral[(n-1)%neutral.length];
}
// Ashlar's licensed scene pairs five sticky images with five service rows.
// Keep only supplied services, never show an invented or empty service card.
function ashlarServiceCount(markup,count){
 const section=/(<section id="services"[^>]*>)([\s\S]*?)(<\/section>)/;
 if(!section.test(markup))throw Error('Ashlar Leistungsszene fehlt.');
 return markup.replace(section,(_,open,body,close)=>{
  const frame=body.match(/(<div class="services__frame" data-8b-items data-8b-fixed=")5(">)([\s\S]*?)(<\/div>)/);
  const list=body.match(/(<ul class="services__list" data-8b-items>)([\s\S]*?)(<\/ul>)/);
  const images=frame?.[3].match(/<img\b[^>]*>/g),rows=list?.[2].match(/<li class="svc">[\s\S]*?<\/li>/g);
  if(images?.length!==5||rows?.length!==5)throw Error('Ashlar Leistungsdarstellung nicht eindeutig.');
  return open+body.replace(frame[0],frame[1]+count+frame[2]+images.slice(0,count).join('\n')+frame[4])
   .replace(list[0],list[1]+rows.slice(0,count).join('\n')+list[3])+close;
 });
}
function ashlarServiceStyle(count){
 const rules=count===1
  ?'#services .services__frame,#services .services__list>li{animation:none;opacity:1}#services .services__frame{clip-path:none}'
  :[[801,55.8,54,32.4,16.2,27],[800,53.399,41.9951,25.1971,12.5985,21]].map(([width,start,step,frameDuration,rowDuration,inset])=>{
   const last=start+step*(count-2),range=(a,b)=>'cover '+(a+inset).toFixed(4)+'vh cover '+(b+inset).toFixed(4)+'vh';
   return '@media ('+(width===801?'min':'max')+'-width:'+width+'px){#services .services__frame{animation-range:'+range(start,last+frameDuration)+'}#services .services__list>li:last-of-type{animation-range:'+range(last,last+rowDuration)+'}}';
  }).join('');
 return '<style data-mos-ashlar-service-count>@media(prefers-reduced-motion:no-preference) and (scripting:enabled){@supports(animation-timeline:view()) and (order:sibling-index()){'+rules+'}}</style>';
}
// The salon template's static gallery has six strips, the cut list four,
// and the hero's badges two. Omit unfilled slots in all three views.
function undertoneServiceCount(markup,count){
 const trim=(pattern,rowPattern,expected,limit,fixed=false)=>{
  const match=markup.match(pattern),rows=match?.[2].match(rowPattern);
  if(rows?.length!==expected)throw Error('Undertone Leistungsdarstellung nicht eindeutig.');
  const open=fixed?match[1].replace('data-8b-fixed="6"','data-8b-fixed="'+limit+'"'):match[1];
  markup=markup.replace(match[0],open+rows.slice(0,limit).join('\n')+match[3]);
 };
 trim(/(<dl class="opening__tones">)([\s\S]*?)(<\/dl>)/,/<div class="opening__tone">[\s\S]*?<\/div>/g,2,Math.min(2,count));
 trim(/(<ul class="shades__row"[^>]*>)([\s\S]*?)(<\/ul>)/,/<li class="shades__strip"[^>]*>[\s\S]*?<\/li>/g,6,count,true);
 trim(/(<ul class="cut__list"[^>]*>)([\s\S]*?)(<\/ul>)/,/<li class="cut__item">[\s\S]*?<\/li>/g,4,count);
 return markup;
}
function undertoneServiceStyle(count){
 // Responsive cards must hold arbitrary bounded service labels. Desktop
 // preserves the native stacked-strip choreography; mobile uses a flowing
 // list and a bounded reveal so tall cards never get clipped in a sticky stage.
 return '<style data-mos-undertone-service-count>#shades .shades__row{grid-template-columns:repeat('+count+',minmax(0,1fr))}#shades .shades__strip{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto auto;min-width:0}#shades .shades__photo{grid-column:1;grid-row:1;margin:8px}#shades .shades__name{grid-column:1;grid-row:2;writing-mode:horizontal-tb;transform:none;white-space:normal;overflow-wrap:anywhere;justify-self:start;padding:8px 12px;font-size:clamp(17px,2.2vw,32px)}#shades .shades__meta{grid-column:1;grid-row:3}#shades .shades__tone{left:18px}#cut .cut__list{grid-template-columns:repeat('+Math.min(2,count)+',minmax(0,1fr))}#cut .cut__item h3{overflow-wrap:anywhere}@media(max-width:900px){#shades .shades__row{grid-template-columns:repeat('+Math.min(2,count)+',minmax(0,1fr))}#shades{height:auto}#shades .shades__stage{position:relative;min-height:0;height:auto}#shades .shades__strip{grid-template-rows:auto auto auto}#shades .shades__name{padding:8px 7px;font-size:17px}#cut .cut__list{grid-template-columns:1fr}#shades .shades__row>.shades__strip{animation:none;translate:none;rotate:none}#shades .shades__photo>img{animation:none;filter:none}}@media(max-width:900px) and (prefers-reduced-motion:no-preference){@supports(animation-timeline:view()){#shades .shades__row>.shades__strip{animation:mos-salon-reveal linear both;animation-timeline:view();animation-range:entry 0% cover 25%}}}@keyframes mos-salon-reveal{from{transform:translateY(30px);opacity:.4}to{transform:none;opacity:1}}</style>';
}
// Footnote's three editorial highlights are examples from the supplied brief, not claims about clinicians.
function footnoteServiceCount(markup,count){
 const list=markup.match(/(<ul class="op-notes" data-8b-items>)([\s\S]*?)(<\/ul>)/);
 const rows=list?.[2].match(/<li class="op-note cell cell--lime">[\s\S]*?<\/li>/g);
 if(rows?.length!==3)throw Error('Footnote Leistungsdarstellung nicht eindeutig.');
 return markup.replace(list[0],list[1]+rows.slice(0,Math.min(3,count)).join('\n')+list[3]);
}
const footnoteStyle=count=>'<style data-mos-footnote-service-count>#opening .op-note{min-width:0;overflow-wrap:anywhere}@media(min-width:861px){#opening .op-notes{grid-template-columns:repeat('+Math.min(3,count)+',minmax(0,1fr))}}</style>';
const mergeSteps=[
 ['Leistung auswählen','Aus den Leistungen des Briefings das passende Anliegen auswählen.','Auswahl'],
 ['Anliegen vorbereiten','Fragen vorab ordnen. In dieser Demo keine personenbezogenen Daten eingeben.','Testdaten'],
 ['Rahmen klären','Voraussetzungen, Verfügbarkeit und Preis durch die Fahrschule bestätigen lassen.','Offen'],
 ['Rückmeldung abstimmen','Kontaktweg und nächste Schritte fachlich prüfen.','Freigabe'],
 ['Nächsten Schritt planen','Erst nach einer tatsächlichen Rückmeldung weiter entscheiden.','Keine Buchung']
];
function mergeSlot(f,n){
 if(n===1)return f.name;
 if(n===2)return 'Vorgeschlagener Anfrageprozess für '+f.name+'. Unabhängige Designstudie, keine offizielle Website.';
 if(n===3)return 'Kontaktablauf ansehen';
 const i=Math.floor((n-4)/4),k=(n-4)%4,step=mergeSteps[i];
 return step?[String(i+1).padStart(2,'0'),...step][k]:'Vorschlag';
}
// Native hero links targeting unselected sections are correctly removed by
// the composer. For these three public demos, provide actual local targets
// inside the retained scene, not a decorative or dead link.
const heroActionsStyle='<style data-mos-hero-actions>.mos-hero-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;min-width:0;max-width:100%}.mos-hero-actions a{display:inline-flex;align-items:center;min-height:44px;max-width:100%;padding:8px 12px;border:1px solid currentColor;color:inherit;text-decoration:underline;overflow-wrap:anywhere;font:600 .9rem/1.25 system-ui,sans-serif}.mos-hero-actions a:focus-visible{outline:2px solid currentColor;outline-offset:3px}#hero .hero__title .hero__period,#hero .hero__title .hero__period *{pointer-events:none}#hero .mos-hero-actions.hero__link{position:relative;z-index:3;pointer-events:auto}#hero .mos-sillage-hero-info{grid-template-columns:minmax(0,1fr) minmax(0,2fr);height:auto}#hero .mos-sillage-hero-info .hero__tagline{min-width:0;overflow-wrap:anywhere;text-align:left}#hero .mos-sillage-hero-info .mos-hero-actions{grid-column:1/-1;justify-self:start;width:100%;min-width:0;max-width:100%}#hero .mos-sillage-hero-info .mos-hero-actions a{min-width:min(120px,100%)}@media(max-width:600px){.mos-hero-actions{justify-self:start;gap:6px}.mos-hero-actions a{font-size:.875rem}}</style>';
function restoreLocalHeroActions(markup,f){
 const targets={
  sillage:{className:'hero__go',pattern:/(<div class="hero__info">[\s\S]*?<\/p>\s*)(<\/div>)/},
  onda:{className:'hero__link',pattern:/(<div class="hero__intro">[\s\S]*?<\/p>\s*)(<\/div>)/},
  fellgate:{className:'opening__links',pattern:/(<div class="opening__lead-in">[\s\S]*?<\/p>\s*)(<\/div>)/}
 };
 const t=targets[f.template];if(!t.pattern.test(markup)||markup.includes('mos-hero-actions'))throw Error('Lokale Hero-Navigation nicht eindeutig.');
 const nav='<nav class="mos-hero-actions '+t.className+'" aria-label="Demo-Navigation"><a href="#mos-kontakt">Anfrageablauf ausprobieren</a><a href="#mos-fakten">Leistungen ansehen</a></nav>';
 markup=markup.replace(t.pattern,(_,open,close)=>(f.template==='sillage'?open.replace('class="hero__info"','class="hero__info mos-sillage-hero-info"'):open)+nav+close);
 if(f.template==='onda'){
  const title=/<h1 class="m-text-2 hero__title" id="hero-title" style="--len:5">/;
  if(!title.test(markup))throw Error('Onda Hero-Titel nicht eindeutig.');
  markup=markup.replace(title,'<h1 class="m-text-2 hero__title" id="hero-title" aria-label="'+esc(f.name)+' – Designstudie" style="--len:5">');
 }
 return markup;
}
function ownArt(theme,i){
 const {paper,ink,accent}=theme,angle=(i*17)%90;
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 1400"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="'+paper+'"/><stop offset="1" stop-color="'+ink+'"/></linearGradient><radialGradient id="b"><stop stop-color="'+accent+'"/><stop offset=".6" stop-color="'+ink+'"/><stop offset="1" stop-color="'+paper+'"/></radialGradient></defs><rect width="1200" height="1400" fill="url(#a)"/><g transform="translate(600 700) rotate('+angle+')"><ellipse rx="420" ry="545" fill="url(#b)"/>'+Array.from({length:18},(_,j)=>'<ellipse rx="'+(120+20*j)+'" ry="'+(230+18*j)+'" fill="none" stroke="'+paper+'" opacity="'+(.15+j*.025)+'" stroke-width="2" transform="rotate('+j*4+')"/>').join('')+'<path d="M-485 250L0-560 485 250 0 540Z" fill="none" stroke="'+accent+'" stroke-width="9"/></g></svg>';
 return 'data:image/svg+xml,'+encodeURIComponent(svg).replaceAll("'","%27");
}
// Private Core v1 archive remains pinned; enhancements are browser-only until versioned rollout.
export function renderPremiumProspect(input,registry,templates,assetBase='/design-engine/',enhanceServiceScenes=true){
 if(input?.template==='isle-thorne')return renderCommerceProspect(prospectPackage(input,enhanceServiceScenes));
 const fallback=renderProspect(input,registry,templates,assetBase,enhanceServiceScenes),f=fallback.facts,t=registry.templates.find(v=>v.id===f.template),hero=t.sections.find(s=>s.role==='hook').anchor,contact=t.sections.find(s=>s.role==='kontakt').anchor;
 const selected=[hero,...(extraScenes[f.template]??[]),contact],brief={slug:'prospect-premium',mode:'demo',lang:'de',base:f.template,business:{name:f.name,niche:t.niche},sections:selected.map(a=>f.template+'#'+a),material:{prices:false,references:false,team:false},meta:{title:f.name+' · Unabhängige Designstudie',description:'Unabhängiger MASCHINE-OS-Prototyp'},texts:{}};
 const baseline=render(brief,registry,templates,{assetBase});
 for(const s of baseline.report.questionnaire.texts){const anchor=s.section.split('#')[1];(brief.texts[s.section]??={})[s.slot]=premiumSlot(f,anchor,s.slot,hero,contact,enhanceServiceScenes)}
 const r=render(brief,registry,templates,{assetBase});
 const native=sectionMarkup(r.html),heroMarkup=selected.filter(a=>a!==contact).map(a=>native.get(a)?.markup??'').join('\n');
 if(!heroMarkup||!r.html.includes(templates.get(f.template).runtime))throw Error('Native Szenen nicht verfügbar.');
 // Render only approved native scenes, not original navigation, footer, forms or unknown data.
 let scenes=heroMarkup.replace(/<!--[\s\S]*?-->/g,'').replace(/<img\b[^>]*>/gi,(tag,i)=>tag.replace(/\ssrcset="[^"]*"/gi,'').replace(/\ssrc="[^"]*"/i,' src="'+ownArt(r.report.theme,i)+'"').replace(/\salt="[^"]*"/i,' alt="Abstraktes Designmotiv – kein Unternehmensfoto"'))
 .replace(/<a\b[^>]*>/gi,tag=>tag.replace(/\shref="[^"]*"/i,' href="#mos-kontakt"'))
 .replace(/<form\b[\s\S]*?<\/form>/gi,'').replace(/\sdata-(?:value|label)="[^"]*"/gi,'');
 if(enhanceServiceScenes&&f.template==='ashlar')scenes=ashlarServiceCount(scenes,f.services.length);
 if(enhanceServiceScenes&&f.template==='undertone')scenes=undertoneServiceCount(scenes,f.services.length);
 if(enhanceServiceScenes&&f.template==='murmur')scenes=personalizeMurmurScene(scenes);
 if(enhanceServiceScenes&&f.template==='footnote')scenes=footnoteServiceCount(scenes,f.services.length);
 if(enhanceServiceScenes&&['sillage','onda','fellgate'].includes(f.template))scenes=restoreLocalHeroActions(scenes,f);
 if(enhanceServiceScenes&&f.template==='two-buckets'){
  const title='<h1 class="m-text-2" id="wash-title">';
  if(!scenes.includes(title))throw Error('Autopflege-Titel nicht eindeutig.');
  scenes=scenes.replace(title,'<h1 class="m-text-2" id="wash-title" aria-label="'+esc(f.name)+' – Designstudie">');
 }
 if(f.template==='sillage'){
  const observed=[];
  scenes=scenes.replace(/(<span class="m-mark__ink" data-glyph=")[^"]+(">)([DESIGN·])(<\/span>)/g,(_match,open,mid,glyph,close)=>{observed.push(glyph);return open+glyph+mid+glyph+close});
  if(observed.join('')!=='DESIGN·')throw Error('Sillage Designschrift nicht eindeutig.');
 }
 const safeBody=fallback.html.match(/<section class="mos-prospect-sources"[\s\S]*?<\/section>/)?.[0],mock=fallback.html.match(/<details class="mos-prospect-mock"[\s\S]*?<\/details>/)?.[0];
 const theme=r.report.theme;
 const csp='<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'sha256-wGe8WoQJ+IOH7k2H+nSx+foQF5Cgz2PByca7qS6Rarw=\' \'sha256-5XKanKGy/CSlovfmS8geYZfGSdAOcR1PIzfYJIq+CkA=\'; style-src \'unsafe-inline\'; img-src data:; font-src https://maschine-os-portfolio-preview.onrender.com data:; connect-src \'none\'; form-action \'none\'; base-uri \'none\'; object-src \'none\'">';
 const css='<style>.mos-banner,.mos-premium,.mos-prospect-sources{font:1rem/1.5 system-ui,sans-serif;background:'+theme.paper+';color:'+theme.ink+';padding:clamp(1rem,5vw,4rem);overflow-wrap:anywhere}.mos-banner{padding:1rem;position:relative;z-index:10;border-bottom:1px solid currentColor}.mos-premium h2{font-size:clamp(2rem,7vw,5rem);line-height:1.04;letter-spacing:-.06em}.mos-premium nav{display:flex;flex-wrap:wrap;gap:12px}.mos-premium a,.mos-banner a{color:inherit;text-decoration:underline}.mos-premium .stage{perspective:1000px;display:grid;place-items:center;min-height:clamp(260px,50vw,600px);overflow:clip;background:'+theme.ink+';color:'+theme.paper+';padding:2rem}.mos-premium .stage ul{width:min(90%,560px);list-style:none;padding:0;display:grid;gap:1rem;transform-style:preserve-3d}.mos-premium .stage li{padding:clamp(1rem,4vw,2rem);border:1px solid currentColor;background:'+theme.ink+';box-shadow:0 12px 40px #0005;font-size:clamp(1rem,3vw,2.4rem);border-left:6px solid '+theme.accent+'}.mos-premium label{display:grid;gap:6px;margin:12px 0}.mos-premium button,.mos-premium select{font:inherit;padding:12px;max-width:100%;border:1px solid currentColor;color:inherit;background:transparent}.mos-premium button:disabled{opacity:.6}.mos-premium details{max-width:720px}.mos-premium summary{cursor:pointer;padding:12px 0}.mos-premium :focus-visible{outline:2px solid '+theme.accent+';outline-offset:4px}@media (prefers-reduced-motion:no-preference){@supports(animation-timeline:view()){.mos-premium .stage li{animation:mos-depth linear both;animation-timeline:view();animation-range:entry 0% cover 35%}}}@keyframes mos-depth{from{transform:rotateX(-24deg) translateZ(-180px) translateY(36px);opacity:.2}to{transform:none;opacity:1}}@media(prefers-reduced-motion:reduce){.mos-premium *{animation:none!important;transform:none!important;scroll-behavior:auto!important}}@media(max-width:500px){.mos-premium .stage{padding:1rem}.mos-premium .stage ul{width:100%}}</style>';
 const flowScript='<script data-mos-local-flow>(()=>{const box=document.querySelector("#mos-kontakt details"),btn=box?.querySelector("[data-mos-check]"),out=box?.querySelector("[data-mos-result]");if(!box||!btn||!out)return;const selections=[...box.querySelectorAll("select")];selections.forEach(select=>select.addEventListener("change",()=>{out.textContent="Auswahl geändert – bitte erneut prüfen."}));btn.addEventListener("click",()=>{if(selections[0].selectedIndex===0){out.textContent="Bitte eine Leistung wählen.";return}out.textContent="Testfall vorbereitet: "+selections.map(x=>x.options[x.selectedIndex].textContent).join(" · ")+". Keine Buchung, kein Versand; fachliche Freigabe offen.";});})();</script>';
 const sectorChoices={
  hwaro:['Beispiel-Anliegen',['Speisekarte / Angebot erfragen','Tischwunsch vorbereiten (Beispiel)']],
  glaze:['Beispiel-Anliegen',['Leistungsdetails erfragen','Terminwunsch vorbereiten (Beispiel)']],
  pipit:['Beispiel-Anliegen',['Erstkontakt vorbereiten','Fragen zum Ablauf sammeln']],
  'two-buckets':['Fahrzeuggröße (Beispiel)',['Kleinwagen','Mittelklasse','SUV / Van']]
 };
 let scopedMock=mock;
 if(enhanceServiceScenes&&Object.hasOwn(sectorChoices,f.template)){
  const [label,choices]=sectorChoices[f.template];
  const generic='<label>Beispiel-Anliegen <select><option>Erstberatung</option><option>Leistung anfragen</option></select></label>';
  if(!scopedMock.includes(generic))throw Error('Anfrage-Testfelder nicht eindeutig.');
  scopedMock=scopedMock.replace(generic,'<label>'+esc(label)+' <select>'+choices.map(choice=>'<option>'+esc(choice)+'</option>').join('')+'</select></label>');
 }
 const interactiveMock=scopedMock.replace('</details>','<button type="button" data-mos-check>Testfall lokal prüfen</button><p role="status" aria-live="polite" data-mos-result>Noch kein Testfall vorbereitet.</p></details>');
 const body='<body><aside class="mos-banner"><strong>Unabhängiger MASCHINE-OS-Prototyp · keine offizielle Unternehmenswebsite · nicht beauftragt.</strong><p><a href="#mos-fakten">Fakten und Quellen</a> · <a href="#mos-kontakt">Kontakt-Demo</a> · abstrakte Originalgrafiken, keine Aufnahmen des Unternehmens.</p></aside><main id="main">'+scenes+'<section class="mos-premium" id="mos-fakten"><p>01 / Leistungen</p><h2>'+esc(f.name)+'</h2><p>'+ (f.mode==='synthetic'?'Fiktive Leistungsbeispiele.':'Aus öffentlich recherchierten Angaben; fachlich zu prüfen.')+'</p><div class="stage"><ul>'+f.services.map(v=>'<li>'+esc(v.label)+'</li>').join('')+'</ul></div><p>Räumlicher Scroll-Effekt (CSS-Perspektive), kein WebGL-Modell. Ohne unterstützte Scrollanimation bleiben alle Inhalte sichtbar.</p></section><section class="mos-premium" id="mos-kontakt"><p>02 / Kontaktprozess</p><h2>Ein möglicher Ablauf.</h2>'+interactiveMock+'</section>'+safeBody+'</main><p class="mos-banner">Design-Grundlage: 8B / MIT. Unabhängige Studie, nicht veröffentlicht.</p>'+templates.get(f.template).runtime+flowScript+'</body></html>';
 let html=r.html.split(/<body[^>]*>/)[0].replace('<head>','<head>'+csp).replace('</head>',css+(enhanceServiceScenes?(f.template==='ashlar'?ashlarServiceStyle(f.services.length):f.template==='undertone'?undertoneServiceStyle(f.services.length):f.template==='murmur'?murmurMobileStyle:f.template==='footnote'?footnoteStyle(f.services.length):['sillage','onda','fellgate'].includes(f.template)?heroActionsStyle:''):'')+'</head>')+body;
 // Only one audited pinned runtime, no network-capable form, frame or external link.
 const scripts=[...html.matchAll(/<script\b[\s\S]*?<\/script>/gi)].map(m=>m[0]);if(scripts.length!==2||scripts[0]!==templates.get(f.template).runtime||scripts[1]!==flowScript||/<(?:form|iframe|object|embed)\b/i.test(html)||/<a\b[^>]*\bhref="(?!#)/i.test(html)||/<img\b[^>]*\bsrc="(?!data:)/i.test(html))throw Error('Native Vorschau enthält unerwartete Aktion oder Ressource.');
 return {...fallback,html,report:r.report,premium:{nativeScenes:selected.filter(a=>a!==contact),pinnedRuntime:true,spatial:'css-perspective',reducedMotion:true}};
}
