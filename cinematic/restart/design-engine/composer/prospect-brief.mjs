// Prospect Studio — local, evidence-labelled independent concepts; no publishing, payment, contact or storage.
import {mixedPreview} from './jarvis-design-selection.mjs';
import {branchProfile} from './branch-content.mjs';
import {validateDraft} from './draft-contract.mjs';
import {esc} from './template.mjs';
const types=Object.freeze({undertone:'Friseur',fellgate:'Kanzlei',ashlar:'Bau & Handwerk',murmur:'Logistik / Software & KI',sillage:'Kreativagentur',onda:'Designstudio',hwaro:'Gastronomie',glaze:'Nagelstudio',pipit:'Logopädie',footnote:'Podologie',merge:'Fahrschule','two-buckets':'Autopflege'});
export const prospectTemplates=types;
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
export function prospectPackage(input){
 const facts=normalizeProspect(input),p=branchProfile(facts.template),sample=facts.mode==='synthetic';
 const draft=validateDraft({topic_title:facts.name,hero:{headline:facts.name,subheadline:sample?'Fiktives Branchenbeispiel · '+types[facts.template]+'.':'Individuelle Designstudie für '+facts.name+' · unabhängiger Entwurf, keine offizielle Website.'},
  problem:'Vorschlag für eine klarere Leistungsübersicht und einen nachvollziehbaren Kontaktweg.',solution:'Vorgeschlagen werden eine responsive Website, strukturierte Leistungen und ein später separat abzustimmender Anfrageprozess.',
  benefits:facts.services.map(v=>(sample?'Beispiel: ':'Öffentlich recherchiert: ')+v.label),
  how_it_works:['Leistungsbereich auswählen','Anliegen vorab strukturieren','Kontaktweg nach Unternehmensfreigabe anschließen'],faq:[{question:'Ist das die offizielle Unternehmenswebsite?',answer:'Nein. Dies ist ein unabhängiger Designvorschlag. Preise, Bewertungen, Team, Öffnungszeiten, Kontaktdaten und Buchungsbedingungen sind nicht bestätigt und werden nicht dargestellt.'}],cta:'Kontaktweg ansehen'});
 const offer={status:'proposal_not_sent',scope:['Responsive Website mit der gewählten Studio-Designsprache','Leistungsübersicht und klarer Anfrageweg','Fachliche Abnahme sowie spätere technische Anbindung nach separater Vereinbarung'],open:['Umfang und Preis individuell abstimmen','Rechte an eigenen Bildern und Markenmaterial bestätigen','Rechtliche Angaben, Kontaktweg und Veröffentlichung separat freigeben',...p.required],externalActions:false};
 return {schemaVersion:1,facts,draft,offer,reviewRequired:true,published:false};
}
export function renderProspect(input,registry,templates,assetBase='/design-engine/'){
 const pkg=prospectPackage(input),result=mixedPreview(pkg.draft,registry,templates,pkg.facts.template,assetBase);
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
