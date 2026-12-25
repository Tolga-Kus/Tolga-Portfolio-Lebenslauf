// Deterministic local brief-to-site-and-proposal factory. No research, AI model,
// external assets, email send, publication, customer claims or pricing authority.
import {cinematicPresets} from './cinematic-scenes.mjs';
import {validateMedia} from './cinematic-media.mjs';
import {generatePage,validatePage,exportProject,exportMediaProject} from './website-builder.mjs';
const bounded=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f<>]/.test(v);
const keys=['brand','sector','audience','service','problem','benefits','price'];
const deny=()=>{throw Error('Briefing prüfen. Keine vertraulichen Angaben oder unbelegten Behauptungen.')};
const trim=(v,max)=>{if(!bounded(v,max))deny();return v.trim()};
// Rights declaration is an operator assertion, never a verified license or release.
function mediaInput(value){
 if(value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||
 !['media','source','rightsDeclared'].every(k=>Object.hasOwn(value,k))||
 value.rightsDeclared!==true)deny();
 const source=trim(value.source,240),media=validateMedia(value.media);
 if(!media)deny();
 return {media,source,rightsDeclared:true};
}
export function createWebsiteProposal(brief,mediaBrief=null){
 const assets=mediaInput(mediaBrief);
 if(!brief||typeof brief!=='object'||Array.isArray(brief)||Object.keys(brief).length!==keys.length||keys.some(k=>!Object.hasOwn(brief,k)))deny();
 const brand=trim(brief.brand,70),audience=trim(brief.audience,100),service=trim(brief.service,90),problem=trim(brief.problem,600);
 const sector=cinematicPresets.find(p=>p.id===brief.sector);if(!sector)deny();
 if(!Array.isArray(brief.benefits)||brief.benefits.length<3||brief.benefits.length>5)deny();
 const benefits=brief.benefits.map(b=>trim(b,180));
 // A price is optional and explicitly supplied by the operator. Never invent one.
 const price=brief.price;if(typeof price!=='string'||price!==''&&!/^[1-9]\d{0,6}(?:[.,]\d{1,2})?$/.test(price))deny();
 const page={brand,audience,headline:service,subheadline:'Für '+audience+'. Lernen Sie unser Angebot kennen.',problem,
  solution:'Entdecken Sie '+service+' und besprechen Sie den passenden Leistungsumfang.',offer:'Leistungsumfang und Konditionen werden individuell vereinbart.',cta:'Angebot entdecken',benefits};
 const variants=[
  {id:'cinematic',label:'Cinematic – '+sector.label,page:{...page,theme:sector.id==='fashion'?'light':'midnight',layout:'cinematic-'+sector.id}},
  {id:'editorial',label:'Editorial – klare Leistungsseite',page:{...page,theme:'light',layout:'service'}},
  {id:'funnel',label:'Funnel – geführter Kundenweg',page:{...page,theme:'forest',layout:'funnel'}}
 ].map(v=>{const p=validatePage(v.page);return {id:v.id,label:v.label,page:p,html:generatePage(p,v.id==='cinematic'&&assets?assets.media:null),project:v.id==='cinematic'&&assets?exportMediaProject(p,assets.media):exportProject(p)}});
 const priceText=price?'Vorgeschlagener Projektpreis: '+price.replace('.',',')+' EUR (Steuern, Umfang und Gültigkeit vor Versand klären).':'Preis: nach Abstimmung des Leistungsumfangs.';
 const subject='Website-Konzept für '+brand;
 const body=['Guten Tag,','','für '+brand+' habe ich drei unveröffentlichte Website-Entwürfe zum Thema „'+service+'“ vorbereitet. Sie richten sich an '+audience+'.','','Ausgangspunkt laut Briefing: '+problem,'','Daran würde ich den Pilot ausrichten (Ziele, deren Nutzen noch zu messen ist):',...benefits.map(b=>'- '+b),'','Diese drei lokal anschaubaren Varianten stehen zur Auswahl:',...variants.map(v=>'- '+v.label),'','Vorgeschlagener Umfang:','- Eine responsive Website auf Basis der gemeinsam ausgewählten Variante.','- Leistungsdarstellung, klarer Kundenweg, Angebotsbereich und eine fachliche Abnahme auf Desktop und Mobil.','- Eigene oder lizenzierte Medien nach Prüfung und Abstimmung.','Noch keine Kontaktanbindung, Veröffentlichung oder Hosting-Beauftragung; rechtliche Inhalte und technische Umsetzung separat abstimmen.','',priceText,'','Gerne zeige ich Ihnen die drei Entwürfe und kläre mit Ihnen, welcher Ablauf zu Ihren Zielen passt.','','Mit freundlichen Grüßen','MASCHINE OS / Tolga Kus'].join('\n');
 return {brand,sector:sector.id,variants,media:assets?{source:assets.source,rightsDeclared:true,reviewRequired:true}:null,offer:{subject,body,reviewRequired:true,sendStatus:'DRAFT_ONLY',notice:'Nur Entwurf. Empfänger, Rechtsgrundlage, Preis, Fakten, Anlagen und Freigabe vor Versand prüfen.'}};
}


 // Portable production handoff, not an execution permit. Always rebuild from the brief.
export function exportProductionPackage(brief,selectedId,mediaBrief=null){
 const result=createWebsiteProposal(brief,mediaBrief);
 if(!result.variants.some(v=>v.id===selectedId))deny();
 return JSON.stringify({schemaVersion:1,kind:'website_offer_draft',status:'DRAFT_ONLY',selectedVariant:selectedId,
  brief:{brand:brief.brand.trim(),sector:brief.sector,audience:brief.audience.trim(),service:brief.service.trim(),problem:brief.problem.trim(),benefits:brief.benefits.map(b=>b.trim()),price:brief.price},
  artifacts:result.variants.map(v=>({id:v.id,label:v.label,html:v.html,project:JSON.parse(v.project)})),
  ...(result.media?{media:result.media}:{}),offer:result.offer,review:{design:'pending',facts:'pending',mediaRights:'pending',browserAcceptance:'pending',commercial:'pending',recipient:'pending'},
  effects:{published:false,sent:false,paymentReceived:false},executionAuthorized:false},null,2);
}

/* Download-only customer review dossier. Always independently regenerate the
 * exact factory result. The preview adapter changes only trusted internal
 * fragment references so srcdoc cannot resolve them against its parent URL.
 * Source and adapted preview hashes are distinct local evidence. */
const dossierEscape=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const digest=async text=>'sha256:'+Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const obviousContact=v=>/[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/|www\.|(?:\+?\d[\s().\/-]*){7,}/i.test(v);
const internalFragments=new Set(['start','problem','loesung','vorteile','angebot','transformation']);
export function offlinePreview(html){
 if(typeof html!=='string'||!html.includes("default-src 'none'")||!html.includes("form-action 'none'")||
  /<(?:script|iframe|frame|form|object|embed|link|base|audio|video|source)\b|\son[a-z]+\s*=|<meta[^>]*http-equiv\s*=\s*["']?refresh|@import\b/i.test(html))deny();
 // Regeneration ensures only known factory markup reaches this adapter.
 // Every active href must be an allowlisted fragment and every source local data.
 const refs=[...html.matchAll(/\s(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)];
 for(const m of refs){
  const v=m[1]??m[2]??m[3];
  if(/^\shref/i.test(m[0])){
   if(!v.startsWith('#')||!internalFragments.has(v.slice(1)))deny();
  }else if(!/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i.test(v))deny();
 }
 return html.replace(/href="(#(?:start|problem|loesung|vorteile|angebot|transformation))"/g,'href="about:srcdoc$1"');
}
export async function createWebsiteDossier(brief,selectedId,mediaBrief,expectedResult){
 const result=createWebsiteProposal(brief,mediaBrief);
 if(!expectedResult||JSON.stringify(expectedResult)!==JSON.stringify(result)||!result.variants.some(v=>v.id===selectedId))deny();
 // There are no recipient/contact fields in this dossier. Reject obvious
 // email, telephone and website strings in brief text; free text still needs review.
 if([brief.brand,brief.audience,brief.service,brief.problem,...brief.benefits].some(obviousContact))throw Error('Keine Kontaktangaben oder Webseitenadressen in die Kundenvorschau übernehmen.');
 const raw=exportProductionPackage(brief,selectedId,mediaBrief),sourceSha256=await digest(raw);
 const artifacts=await Promise.all(result.variants.map(async v=>{
  const previewHtml=offlinePreview(v.html);
  return {id:v.id,label:v.label,sourceSha256:await digest(v.html),previewSha256:await digest(previewHtml),previewHtml};
 }));
 const descriptions={cinematic:'Emotionaler Einstieg, visuelle Geschichte und interaktiver Szenenvergleich.',editorial:'Klare Leistungsdarstellung mit Problem, Lösung, Nutzen und Angebotsbereich.',funnel:'Vier nachvollziehbare Schritte vom Problem zur unverbindlichen Angebotsansicht.'};
 const chosen=artifacts.find(a=>a.id===selectedId);
 const offer=result.offer.body.split('\n\n').map(part=>'<p>'+dossierEscape(part).replace(/\n/g,'<br>')+'</p>').join('');
 const cards=artifacts.map((a,i)=>'<details id="design-'+a.id+'"'+(a.id===selectedId?' open':'')+'><summary><span class="index">0'+(i+1)+'</span><span><strong>'+dossierEscape(a.label)+'</strong><small>'+dossierEscape(descriptions[a.id])+'</small></span>'+(a.id===selectedId?'<span class="selected">Vorauswahl</span>':'')+'</summary><div class="preview-wrap"><p class="frame-note">Originaler lokaler Entwurf · eigenständige Vorschau · interne Navigation bleibt innerhalb des Rahmens.</p><iframe title="'+dossierEscape(a.label)+'" sandbox="" referrerpolicy="no-referrer" srcdoc="'+dossierEscape(a.previewHtml)+'"></iframe><p class="hash">HTML-Quellversion: '+a.sourceSha256+'<br>Vorschauversion: '+a.previewSha256+'</p></div></details>').join('');
 const choices=artifacts.map(a=>'<label class="choice"><input type="radio" name="design-choice" value="'+a.id+'"'+(a.id===selectedId?' checked':'')+'><span>'+dossierEscape(a.label)+'</span></label>').join('');
 const html='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src data:; frame-src about:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>Website-Konzept | '+dossierEscape(result.brand)+'</title><style>'+
 ':root{font:16px/1.6 system-ui,sans-serif;color:#14243a;background:#edf2f2;--ink:#172e36;--teal:#165d5d;--line:#c0d0cf}*{box-sizing:border-box}body{margin:0}main{max-width:1120px;width:100%;margin:auto;padding:clamp(12px,4vw,36px);min-width:0}h1,h2,h3,p,strong,span,small{overflow-wrap:anywhere}header{background:#102d32;color:#fff;padding:clamp(20px,5vw,56px);border-radius:20px;position:relative;overflow-wrap:anywhere}header:before{content:"";display:block;width:60px;height:5px;border-radius:4px;background:#a5e8dc;margin-bottom:24px}.kicker{font-size:.77rem;letter-spacing:.13em;text-transform:uppercase;font-weight:650;color:#95d8cf}h1{font-size:clamp(33px,6vw,65px);font-weight:620;letter-spacing:-.04em;line-height:1.04;margin:12px 0 18px;max-width:22ch}header p{max-width:65ch;color:#dbedeb;margin:6px 0}.lead{font-weight:650;color:#fff}section{margin-top:24px;min-width:0;max-width:100%}.panel{background:#fff;border:1px solid var(--line);border-radius:16px;padding:clamp(16px,3vw,30px)}h2{font-size:clamp(22px,3vw,30px);letter-spacing:-.025em;line-height:1.18;margin:5px 0 10px}.status{border-left:4px solid #e8bf83;background:#fff2df;padding:12px;color:#604016;border-radius:5px;margin:12px 0}.summary-line{color:var(--teal);font-weight:700}fieldset{min-width:0;border:1px solid var(--line);border-radius:12px;padding:12px;margin:0}legend{padding:0 6px;font-weight:650}.choice{display:flex;align-items:flex-start;gap:8px;cursor:pointer;padding:9px 5px}.choice input{margin-top:6px;flex:none;accent-color:#165d5d}details{background:#fff;border:1px solid #afc7c5;border-radius:16px;margin:14px 0;overflow-wrap:anywhere}summary{cursor:pointer;display:flex;align-items:center;gap:12px;padding:18px;flex-wrap:wrap;list-style-position:inside;color:var(--ink)}summary:focus-visible,input:focus-visible{outline:3px solid #19766e;outline-offset:3px}summary .index{font-size:1.6rem;letter-spacing:-.05em;color:var(--teal);font-weight:700}summary span:nth-child(2){flex:1;min-width:0}summary small{display:block;color:#465e64;font-size:.88rem;margin-top:3px}.selected{background:#d7ede8;color:#184d45;padding:4px 8px;border-radius:30px;font-size:.78rem;font-weight:650}.preview-wrap{padding:0 clamp(8px,2vw,18px) 15px;min-width:0}iframe{display:block;border:1px solid #aebebe;border-radius:12px;width:100%;max-width:100%;min-width:0;height:clamp(540px,76vh,920px);background:#fff}.frame-note,.hash{font-size:.76rem;color:#465e64;overflow-wrap:anywhere}.offer{max-width:76ch}.offer p{margin:10px 0}.hash{font-variant-numeric:tabular-nums}footer{margin-top:24px;border-top:1px solid var(--line);padding-top:12px;font-size:.86rem;color:#465e64;overflow-wrap:anywhere}@media(max-width:520px){header{border-radius:12px}summary{padding:12px;gap:8px}summary .index{font-size:1.2rem}iframe{border-radius:6px;height:72vh;min-height:450px}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}'+
 '</style></head><body><main><header><p class="kicker">MASCHINE OS / Konzeptvorschau · Unveröffentlicht</p><h1>'+dossierEscape(result.offer.subject)+'</h1><p class="lead">'+dossierEscape(brief.service.trim())+'</p><p>Drei unterschiedliche Designrichtungen aus demselben Briefing. Öffnen Sie die Vorschauen, vergleichen Sie den Kundenweg und wählen Sie Ihre bevorzugte Variante zur gemeinsamen Besprechung.</p></header>'+
 '<section class="panel"><h2>Ihre Auswahl für das Gespräch</h2><p class="summary-line">Vorauswahl: '+dossierEscape(chosen.label)+'</p><fieldset><legend>Bevorzugtes Konzept (nur in dieser Ansicht)</legend>'+choices+'</fieldset><p>Keine Auswahl wird übertragen oder gespeichert. Ihre Präferenz und offene Fragen anschließend separat besprechen.</p><p class="status">Dies ist eine interne bzw. vorläufige Konzeptmappe. Kein freigegebenes Angebot, keine Bestellung, keine Veröffentlichung oder Zahlungsfunktion. Fakten, Preis, Umfang, Rechtstexte und Medien-Rechte separat prüfen.</p></section>'+
 '<section><h2>Die drei interaktiven Entwürfe</h2><p>Zum Öffnen oder Schließen die jeweilige Designrichtung auswählen. Die Entwürfe bleiben lokal, ohne Kontakt-, Tracking- oder Bestellfunktion.</p>'+cards+'</section>'+
 '<section class="panel"><h2>Vorgeschlagener Leistungsumfang</h2><div class="offer">'+offer+'</div><p class="status">'+dossierEscape(result.offer.notice)+'</p></section><footer><p class="hash">Paket-Quellversion (lokaler SHA-256): '+sourceSha256+'</p><p>Die Prüfsummen binden die erzeugten Dateien und die lokalen, ausschließlich für Rahmen-Navigation angepassten Vorschauen. Kein Unterschrifts- oder Freigabenachweis. Nicht automatisch weiterleiten.</p></footer></main></body></html>';
 return {sourceSha256,selectedVariant:selectedId,artifacts,html,authority:'none',executionAuthorized:false,effects:{published:false,sent:false,paymentReceived:false}};
}
