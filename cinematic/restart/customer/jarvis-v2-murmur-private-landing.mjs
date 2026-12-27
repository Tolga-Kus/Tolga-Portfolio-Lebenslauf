// Local, review-only faithful native Murmur draft. No route, authorization,
// storage, provider, publication or browser attestation. The static trusted
// preparer separately binds immutable approved input and outcome bytes.
import {createHash} from 'node:crypto';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
import {renderFullNativeOfflineProof} from '../design-engine/composer/full-native-offline-proof.mjs';
import {sectionMarkup,textNodes,decode,esc} from '../design-engine/composer/template.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const fixedHash='cb41b3e8ea7b506d3409d5127954e281f2aac6bbd7a4eb06c274bf7a35683b8b';
const fail=()=>{throw Error('MURMUR_PRIVATE_LANDING_UNCONFIRMED')};
const field=(p,v)=>({path:p,value:v});
function leaves(v,path='$'){
 if(v===null||typeof v!=='object'||Array.isArray(v)&&v.length===0)return [[path,v]];
 return Object.entries(v).sort(([a],[b])=>Array.isArray(v)?Number(a)-Number(b):a<b?-1:a>b?1:0).flatMap(([k,x])=>leaves(x,path+'.'+k));
}
const textStyle='white-space:pre-wrap;overflow-wrap:anywhere;word-break:normal';
function replaceExact(html,old,next){if(html.split(old).length!==2)fail();return html.replace(old,()=>next)}
const scriptAndStyle=html=>[...html.matchAll(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m=>m[0]);
function snapshot(value){
 let count=0;
 function copy(v,depth){
  if(++count>400||depth>8)fail();
  if(v===null||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v))return v;
  if(typeof v==='string'&&v.length<=2000)return v;
  if(!v||typeof v!=='object')fail();
  const array=Array.isArray(v);
  if(Object.getPrototypeOf(v)!==(array?Array.prototype:Object.prototype))fail();
  const keys=Reflect.ownKeys(v);
  if(array&&(v.length>100||keys.length!==v.length+1||!keys.includes('length')))fail();
  const out=array?[]:{};
  for(const key of keys){
   if(array&&key==='length')continue;
   if(typeof key!=='string'||key==='__proto__'||array&&!/^(?:0|[1-9][0-9]*)$/.test(key))fail();
   const d=Object.getOwnPropertyDescriptor(v,key);
   if(!d?.enumerable||!Object.hasOwn(d,'value'))fail();
   Object.defineProperty(out,key,{value:copy(d.value,depth+1),enumerable:true,writable:true,configurable:true});
  }
  if(array&&out.length!==v.length)fail();
  return out;
 }
 return copy(value,0);
}
export function renderFaithfulMurmurLanding(approvedInput,payload){
 // This pure renderer cannot establish approval; callers must use the trusted
 // opaque-token preparer. A malformed payload never reaches the original.
 const p=snapshot(payload),input=snapshot(approvedInput);
 if(!validateCustomerLandingDraft(p,input))fail();
 const limits=[[p.hero.headline,64],[p.hero.subheadline,150],[p.problem,180],[p.solution,180],[p.offer_text,180],[p.target_audience,90], ...p.benefits.map(x=>[x,100]),...p.how_it_works.map(x=>[x,100])];
 if(limits.some(([v,max])=>v.length>max||v.split(/\s+/).some(w=>w.length>32)))fail();
 const leafFields=leaves(p);
 const base=renderFullNativeOfflineProof();
 if(base.receipt.contentHash!==fixedHash||sha(Buffer.from(base.html))!==fixedHash||base.receipt.sections!==12||base.receipt.mediaAssets.length!==15||base.receipt.runtimeScripts!==2)fail();
 const benefit=i=>i<p.benefits.length?field('$.benefits.'+i,p.benefits[i]):'Kein weiterer freigegebener Nutzen.';
 const step=i=>i<p.how_it_works.length?field('$.how_it_works.'+i,p.how_it_works[i]):'Kein weiterer freigegebener Schritt.';
 const note='Der Entwurf bleibt offen.';
 const actions=['Entwurf','Später','Offen'];
 const chips=Array.from({length:18},(_,i)=>['Entwurf','Inhalt prüfen','Keine Veröffentlichung','Beispielansicht','Keine Buchung','Keine Übermittlung'][i%6]);
 const slots={
 navigation:['Ablauf','Nutzen','Beispiele','Angebot','Offene Fragen','Kontakt-Demo','Menü','Schließen','Ablauf','Nutzen','Beispiele','Angebot','Offene Fragen','Kontakt-Demo','Kontakt-Demo'],
 noise:[field('$.hero.headline',p.hero.headline),field('$.hero.subheadline',p.hero.subheadline),field('$.cta.label',p.cta.label),'Prüfnotiz lesen',...chips,'Interne Vorschau','Entwurf',note,'Inhalt prüfen','Freigabe offen','Kein Versand',...actions],
 sources:['Freigegebener Nutzen.',field('$.target_audience',p.target_audience),...Array.from({length:5},(_,i)=>[benefit(i),i<p.benefits.length?'Angabe aus dem Entwurf':'Nicht belegt','Nutzen '+(i+1)]).flat()],
 note:['7:40','98%','Beispielansicht','Prüfnotiz',note,'Weil','Inhalt prüfen','Freigabe offen','Kein Versand',...actions,'Musteranzeige · Status offen.','Problem und Prüfung.',field('$.problem',p.problem),'Entwurf','Die Angaben stammen aus dem Entwurf.','Prüfung','Keine Aussage ist als geprüft bestätigt.','Freigabe','Weitere Ausführung nur nach separater Freigabe.','Ohne ausreichenden Kontext bleibt die Entscheidung offen.'],
 makers:['Freigegebene Schritte.','Stockporträts sind nur Designmotive, keine Kunden, Partner, Mitarbeitenden oder Erfahrungsberichte.',...Array.from({length:5},(_,i)=>['Schritt '+(i+1),'Ablaufentwurf · kein Zitat',step(i)]).flat()],
 field:['Private Prüfansichten.','Drei neutrale Designansichten; keine Kundenstimmen oder tatsächlichen Ergebnisse.','Entwurf','Angaben prüfen.','Offen','Rechte','Freigabe ausstehend.','Offen','Ergebnis','Keine Ausführung bestätigt.','Offen'],
 manifesto:['Privater Entwurf.','Angaben prüfen.','Freigabe offen.','Deine Entscheidung.',field('$.solution',p.solution),'Tatsächliche Anforderungen, Rechte, Datenhaltung und externe Aktionen müssten separat geprüft und genehmigt werden.'],
 surfaces:['Designansicht. Mehrere Formate.','App, E-Mail, Nachricht und Druckansicht sind nur ursprüngliche Muster; keine Kanäle sind verbunden.','Demo',note,'Sperrbildschirm','Interne Vorschau','Designzeichen','07:40','Prüfnotiz',note,'Postfach','Beispielmail, kein Versand',note,'Muster · nichts gesendet','Textnachricht','Für den Testablauf','Prüfbeispiel',note,'Druckkarte','Beispielansicht'],
 pricing:['Angebot im Entwurf.',field('$.offer_text',p.offer_text),'Entwurf','Demo','Test','Private Vorschau.','Inhalt prüfen','Umfang offen','Technik offen','Preis nicht bestätigt','Keine Buchung',p.cta.label,'Keine echte Systemanbindung.','Prüfung','Demo','Test','Keine verbindliche Zusage.','Rechte prüfen','Freigabe offen','Offene Fragen','Menschliche Prüfung','Kein Versand','Kontakt-Demo','Keine echte Ausführung.'],
 faq:['Offene Fragen.','Keine freigegebenen FAQ im Entwurf.','Diese Hinweise sind keine Kundenangaben.','Welche Angaben fehlen?','Siehe vollständiges Prüfprotokoll.','Sind Aussagen geprüft?','Nein, siehe Freigabestatus.','Ist die Vorschau veröffentlicht?','Nein, diese Datei ist nur eine lokale private Vorschau.','Gibt es Kundenstimmen?','Keine freigegebenen Kundenstimmen im Entwurf.','Werden Daten gesendet?','Nein, es gibt keine Übermittlung.','Ist die Freigabe erteilt?','Der Entwurf benötigt separate Freigaben.'],
 contact:['Kontakt-Demo · kein Versand.','Telefon','Standort','Keine bestätigte Adresse','Zeiten','Öffnungszeiten offen'],
 footer:[field('$.topic_title',p.topic_title),'So geht’s','Nutzen','Beispiele','Angebot','Offene Fragen','Kontakt-Demo','Unabhängige Arbeitsprobe · Design:','8B','Nach oben']
 };
 let html=base.html;const mapped=[];
 const sourceSections=sectionMarkup(base.html);
 for(const [anchor,section]of sourceSections){
  const values=slots[anchor],old=textNodes(section.markup).filter(n=>n.slot);
  if(!values||old.length!==values.length)fail();
  let i=0;
  let markup=textNodes(section.markup).map(n=>{
   if(!n.slot)return n.tag??n.text;
   const [,lead,trail]=/^(\s*)[\s\S]*?(\s*)$/.exec(n.text);
   const v=values[i],index=i++;if(typeof v!=='string')mapped.push({path:v.path,anchor,index});
   return lead+esc(typeof v==='string'?v:v.value)+trail;
  }).join('');
  if(i!==old.length)fail();
  html=replaceExact(html,section.markup,markup);
 }
 // Copy specific reviewed original accessibility labels into neutral German;
 // keep original image alt and stock provenance unaltered.
 for(const [old,next]of [
  ['aria-label="murmur, back to the top"','aria-label="Originaldesign Murmur, nach oben"'],
  ['aria-label="Main"','aria-label="Hauptnavigation"'],
  ['aria-label="Menu"','aria-label="Menü"'],
  ['aria-label="Signals murmur read this week"','aria-label="Neutrale Entwurfsanzeigen"'],
  ['aria-label="This week\'s note"','aria-label="Private Entwurfsnotiz"'],
  ['aria-label="A phone showing murmur\'s Monday note: restock the small bowls before Saturday\'s market, with three reasons and the answers Done, Later and Not for us."','aria-label="Telefon als illustrative Entwurfsansicht, keine Nachricht"'],
  ['<title>Muster Prozessstudio Nord · Unabhängige Arbeitsprobe</title>','<title>'+esc(p.topic_title)+' · Privater Entwurf</title>'],
  ['property="og:title" content="Muster Prozessstudio Nord · Unabhängige Arbeitsprobe"','property="og:title" content="'+esc(p.topic_title)+' · Privater Entwurf"']
 ])html=replaceExact(html,old,next);
 // Make the complete, exact approved content available visibly, including null,
 // booleans, empty arrays and all quality/legal/SEO fields. This is supplementary
 // review content, never a hidden or claims-verified customer website.
 const ledger='<section id="mos-approved-fields" aria-labelledby="mos-approved-heading" style="box-sizing:border-box;max-width:100%;margin:2rem auto;padding:clamp(1rem,4vw,3rem);color:#181818;background:#fff;"><h2 id="mos-approved-heading">Vollständiges internes Prüfprotokoll</h2><p>Werte aus dem freigegebenen Textentwurf. Keine Freigabe der Ausführung, kein Kundenversand, keine Veröffentlichung. Leere Listen und fehlende Angaben bleiben sichtbar.</p><dl style="max-width:100%;'+textStyle+'">'+leafFields.map(([path,value])=>'<div style="border-top:1px solid #ccc;padding:.65rem 0;"><dt style="font-weight:600;'+textStyle+'">'+esc(path)+'</dt><dd data-mos-approved-field="'+esc(path)+'" style="margin:.25rem 0 0;'+textStyle+'">'+esc(JSON.stringify(value))+'</dd></div>').join('')+'</dl></section>';
 html=replaceExact(html,'<details id="mos-native-license">',ledger+'<details id="mos-native-license">');
 const finalSections=sectionMarkup(html);
 if(JSON.stringify([...sourceSections.keys()])!==JSON.stringify([...finalSections.keys()])||JSON.stringify(scriptAndStyle(base.html))!==JSON.stringify(scriptAndStyle(html)))fail();
 const map=new Map(leafFields);
 for(const {path,anchor,index} of mapped){
  const slot=textNodes(finalSections.get(anchor).markup).filter(n=>n.slot)[index];
  if(!map.has(path)||decode(slot.text.trim())!==map.get(path))fail();
 }
 if(new Set(mapped.map(x=>x.path)).size!==mapped.length||mapped.length!==8+p.benefits.length+p.how_it_works.length)fail();
 // Fixed proof already checked every byte of image/font assets, scripts,
 // forms, and restrictive CSP. Keep the exact resource/control attributes here.
 const attrs=h=>[...h.matchAll(/\b(?:src|href|action|formaction|srcset|on[a-z]+)="[^"]*"/gi)].map(m=>m[0]);
 if(JSON.stringify(attrs(base.html))!==JSON.stringify(attrs(html)))fail();
 // Rights/credits and full original CSS/runtime are byte-identical.
 const contentHash=sha(Buffer.from(html)),bytes=Buffer.byteLength(html,'utf8');
 if(bytes>2*1024*1024||html.includes('Pick-Konzept')||html.includes('Muster Prozessstudio Nord')||html.includes('Seriennummernabweichung'))fail();
 const {synthetic:fixedSynthetic,...sourceReceipt}=base.receipt;void fixedSynthetic;
 const receipt={...sourceReceipt,contentHash,bytes,sourceClassification:'unconfirmed_private_draft',reviewOnly:true,productionReady:false,fullApprovedFields:leafFields.length,mappedNativeFields:mapped,storage:'none',browserQa:'not_run',externalActions:false,published:false};
 return {html,receipt};
}
