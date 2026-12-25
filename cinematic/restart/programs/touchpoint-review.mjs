// QR Touchpoint → local manual review transfer. Integrity only, never authority or a target reachability check.
import {validateWorkflow} from './automation-studio.mjs';
import {validatePage} from './website-builder.mjs';
export const QR_REVIEW_SCHEMA='mos-qr-touchpoint-review-v1';
const PROJECT_KEYS=['schema','status','idea_id','brand','headline','target_url','theme','external_effect','publish_authorized'];
const REVIEW_KEYS=['schema','status','source_project_json','source_sha256','external_effect','publish_authorized','execution_authorized'];
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const fail=()=>{throw Error('QR-Prüfdatei ungültig.');};
const text=(v,max)=>typeof v==='string'&&v.length<=max&&!/[<>\x00-\x1f\x7f]/.test(v);
function projectFromRaw(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>4096)fail();
 const p=JSON.parse(raw);
 if(JSON.stringify(p,null,2)!==raw)fail();
 if(!exact(p,PROJECT_KEYS)||p.schema!=='mos-qr-touchpoint-v1'||p.status!=='local_draft'||!Number.isInteger(p.idea_id)||p.idea_id<1||p.idea_id>100||!text(p.brand,60)||!text(p.headline,80)||!['','dark','warm'].includes(p.theme)||p.external_effect!==false||p.publish_authorized!==false||typeof p.target_url!=='string'||p.target_url.length>500||/[^\x20-\x7e]/.test(p.target_url))fail();
 const u=new URL(p.target_url);
 if(u.protocol!=='https:'||u.username||u.password||!u.hostname||u.href!==p.target_url)fail();
 return p;
}
async function hash(raw){
 if(!globalThis.crypto?.subtle)fail();
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));
 return 'sha256:'+[...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
export async function buildTouchpointReview(raw){
 projectFromRaw(raw);
 return {schema:QR_REVIEW_SCHEMA,status:'local_review_draft',source_project_json:raw,source_sha256:await hash(raw),external_effect:false,publish_authorized:false,execution_authorized:false};
}
export async function readTouchpointReview(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>8192)fail();
 const packet=JSON.parse(raw.replace(/^\ufeff/,''));
 if(!exact(packet,REVIEW_KEYS)||packet.schema!==QR_REVIEW_SCHEMA||packet.status!=='local_review_draft'||packet.external_effect!==false||packet.publish_authorized!==false||packet.execution_authorized!==false||typeof packet.source_sha256!=='string'||!/^sha256:[a-f0-9]{64}$/.test(packet.source_sha256))fail();
 const p=projectFromRaw(packet.source_project_json);
 if(await hash(packet.source_project_json)!==packet.source_sha256)fail();
 const binding=packet.source_sha256;
 // Review notes intentionally preserve the full exact source file digest, not a clickable destination or native execution request.
 const workflow=validateWorkflow({version:1,name:'QR-Prüfung · '+(p.brand.trim()||'Musterbetrieb')+' · '+binding.slice(7,19),trigger:'manual',steps:[
  {id:'qr-ziel',type:'review',input:{note:'QR-Projekt Idee '+p.idea_id+' · '+binding+'. Exakte Quelldatei behalten. Ziel-URL, Rechtsgrundlage und angezeigte Angaben manuell prüfen; keine Erreichbarkeitsprüfung erfolgt.'}},
  {id:'qr-druck',type:'review',input:{note:'QR-Projekt '+binding+'. Druckentwurf mit echtem Mobiltelefon scannen, Lesbarkeit und Zieladresse abgleichen. Diese lokale Prüfung weist keinen echten Scan nach.'}},
  {id:'qr-pilot',type:'review',input:{note:'QR-Projekt '+binding+'. Kontaktweg und Datenschutz vor Pilot prüfen. Kein Versand, keine Buchung, kein Tracking, keine Veröffentlichung oder NFC-Schreibfreigabe.'}},
  {id:'bericht',type:'report',input:{}}]});
 return {workflow,project:p,sourceSha256:binding};
}

/* Readable QR pilot offer from the exact current project and SVG; no destination
 * request, physical scan, tracking, customer action or publish authority. */
const xml=v=>v.replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[s]));
function wrapPilotLine(str,max){let words=str.split(/\s+/),lines=[],line='';for(let w of words){if((line+' '+w).length>max&&line){lines.push(line);line=''}while(w.length>max){lines.push(w.slice(0,max));w=w.slice(max)}line=(line+' '+w).trim()}if(line)lines.push(line);return lines}
const MATRIX=/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 (\d{2,3}) \1" shape-rendering="crispEdges" aria-label="QR-Code"><rect width="100%" height="100%" fill="white"\/><path fill="black" d="(?:M\d{1,3} \d{1,3}h1v1h-1z)+"\/><\/svg>$/;
const obviousContact=v=>/[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/|www\.|(?:\+?\d[\s().\/-]*){7,}/i.test(v);
const pilotFail=()=>{throw Error('Pilotmappe ungültig: Projekt, Aufsteller und Idee müssen exakt zusammenpassen.');};
// Independent reconstruction of the established 90 × 150 mm SVG from the
// validated project and the trusted local QR matrix. Any drift in the original
// print exporter blocks this additional dossier rather than silently changing it.
export function renderTouchpointPilotSvg(raw,matrix,ideaTitle){
 const p=projectFromRaw(raw);
 if(typeof matrix!=='string'||matrix.length>400000||!MATRIX.test(matrix)||!text(ideaTitle,100)||!ideaTitle.trim())pilotFail();
 const th=p.theme,bg=th==='dark'?'#082c3c':th==='warm'?'#f4dfc6':'#f9f8f2',fg=th==='dark'?'#fff':th==='warm'?'#4b2824':'#12333d',
  brand=wrapPilotLine(p.brand||'Musterbetrieb',20),head=wrapPilotLine(p.headline||ideaTitle,30),url=wrapPilotLine(p.target_url,45);
 const texts=(lines,y,size,step)=>lines.map((l,i)=>'<text x="450" y="'+(y+i*step)+'" font-size="'+size+'">'+xml(l)+'</text>').join('');
 const brandY=150,headY=brandY+brand.length*62+35,urlY=1100,q=matrix.replace('<svg ','<svg x="185" y="505" width="530" height="530" ');
 return '<svg xmlns="http://www.w3.org/2000/svg" width="90mm" height="150mm" viewBox="0 0 900 1500"><rect width="900" height="1500" rx="45" fill="'+bg+'"/><g text-anchor="middle" fill="'+fg+'" font-family="Arial,sans-serif"><text x="450" y="70" font-size="24">KAMERA ÖFFNEN · CODE SCANNEN</text>'+texts(brand,brandY,55,62)+texts(head,headY,32,38)+q+texts(url,urlY,17,23)+'</g></svg>';
}
export async function buildTouchpointPilot(raw,svg,lookupIdea,matrixForUrl){
 const p=projectFromRaw(raw),u=new URL(p.target_url);
 if(u.href.includes('?')||u.href.includes('#')||obviousContact(decodeURIComponent(u.pathname))||[p.brand,p.headline].some(obviousContact))throw Error('Für die Pilotmappe eine HTTPS-Zielseite ohne Parameter oder Fragment und Angaben ohne Kontakt-/Personendaten verwenden.');
 if(typeof lookupIdea!=='function'||typeof matrixForUrl!=='function')pilotFail();
 const entry=lookupIdea(p.idea_id);
 if(!entry||entry.id!==p.idea_id||!['category','title','format','experience','measure'].every(k=>text(entry[k],250)&&entry[k].trim()))pilotFail();
 const idea={id:entry.id,category:entry.category,title:entry.title,format:entry.format,experience:entry.experience,measure:entry.measure};
 const reconstructed=renderTouchpointPilotSvg(raw,matrixForUrl(p.target_url),idea.title);
 if(svg!==reconstructed)pilotFail();
 const [source_sha256,svg_sha256,idea_sha256]=await Promise.all([hash(raw),hash(reconstructed),hash(JSON.stringify(idea))]);
 const brand=p.brand.trim()||'Musterbetrieb',headline=p.headline.trim()||idea.title;
 const theme={'':'Studio Offwhite',dark:'Midnight Premium',warm:'Warm Craft'}[p.theme];
 const html='<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'none\'; style-src \'unsafe-inline\'; img-src \'none\'; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>QR-Pilotmappe | '+xml(brand)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#142d34;background:#edf2f2;--line:#c0d0cf;--teal:#165d5d}*{box-sizing:border-box}body{margin:0}main{max-width:980px;width:100%;min-width:0;margin:auto;padding:clamp(12px,4vw,36px);overflow-wrap:anywhere}header{background:#102d32;color:#fff;padding:clamp(20px,4vw,38px);border-radius:16px;border-top:5px solid #a5e8dc}h1{font-size:clamp(30px,5vw,47px);line-height:1.04;letter-spacing:-.03em;margin:8px 0 12px}h2{font-size:clamp(20px,3vw,26px);line-height:1.15;margin:4px 0 10px}p,dd,li,dt{overflow-wrap:anywhere;margin:6px 0}.kicker{font-size:.77rem;letter-spacing:.13em;color:#a6e2d9;font-weight:650}.note{font-size:.83em;color:#466167}.warning{border-left:4px solid #b66f30;background:#fff2df;color:#603f1a;padding:10px;border-radius:4px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px;margin-top:18px}.panel{min-width:0;max-width:100%;background:#fff;border:1px solid var(--line);border-radius:12px;padding:clamp(12px,3vw,22px);margin:14px 0}.grid .panel{margin:0}.poster{margin:12px auto;width:90mm;max-width:100%;aspect-ratio:3/5}.poster>svg{display:block;width:100%;height:auto;max-width:100%;border-radius:7px}.poster-note{font-size:.82rem;text-align:center}.phone{border:2px solid #b5cecc;border-radius:18px;padding:16px;background:#f2f7f6;margin:11px 0;color:#153a3b}.step{display:block;font-weight:700;color:var(--teal);font-size:.85em}ol{padding-left:22px}li{margin:6px 0}dl{margin:8px 0}dt{font-weight:650;color:var(--teal)}dd{margin:2px 0 10px}.hash{font-size:.72rem;overflow-wrap:anywhere}footer{margin-top:16px;border-top:1px solid var(--line);padding-top:8px;font-size:.81rem;color:#466167}@media print{:root{background:white;color:black;font-size:10pt;line-height:1.24}main{padding:0;max-width:none}header{background:white;color:#142d34;padding:0;border-top:3px solid #165d5d}header .kicker{color:#165d5d}h1{font-size:23pt}h2{font-size:14pt}.grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.panel{padding:8px;margin:6px 0;break-inside:avoid}.poster{width:90mm;max-width:100%}.warning{background:white}footer{font-size:8pt}@page{size:A4;margin:13mm}}'+
 '</style></head><body><main><header><p class="kicker">MASCHINE OS / QR-KONTAKTPUNKT · LOKALER PILOTENTWURF</p><h1>QR-Pilotmappe | '+xml(brand)+'</h1><p>'+xml(idea.category)+' · '+xml(idea.title)+'</p><p>Eine konkrete Designstudie und ein Vorschlag für den nächsten Kundenweg. Umfang, technische Umsetzung und Preis nach gemeinsamer Abstimmung.</p></header>'+
 '<p class="warning"><strong>Nur Voransicht, nicht produktionsreif.</strong> Zieladresse ist nicht abgerufen oder auf Erreichbarkeit geprüft. Kein physischer Scan, keine tatsächliche Interaktion, kein Tracking, keine Bestellung, keine Veröffentlichung oder Zahlung.</p>'+
 '<div class="grid"><section class="panel"><h2>Ihr Aufsteller</h2><p class="note">'+xml(idea.format)+' · '+xml(theme)+' · Original-Druckentwurf 90 × 150 mm</p><div class="poster">'+reconstructed+'</div><p class="poster-note">Angezeigtes Original-SVG als skalierte Ansicht. Erst nach realem Mobiltest separat zum Druck freigeben. Nicht aufstellen oder verteilen.</p></section>'+
 '<section class="panel"><h2>Vorgesehener Kundenweg</h2><p><strong>'+xml(headline)+'</strong></p><div class="phone"><span class="step">01 · Kontaktpunkt</span><p>Aufsteller am abgestimmten Ort zeigen.</p><span class="step">02 · Zielseite (geplant)</span><p>'+xml(idea.experience)+'</p><span class="step">03 · Prüfung</span><p>Den konkreten Ablauf separat testen und freigeben; keine automatische Übergabe.</p></div><dl><dt>Zieladresse im QR (nur Text, kein Link)</dt><dd>'+xml(p.target_url)+'</dd><dt>Vorgesehene Messgröße</dt><dd>'+xml(idea.measure)+'</dd></dl><p>Messung erst vereinbaren und ggf. manuell mit zulässigen Daten durchführen. Keine Messwerte, kein nachgewiesener Nutzen.</p></section></div>'+
 '<section class="panel"><h2>Vorgehen für einen möglichen Pilot</h2><ol><li>Zielseite, Inhalte und Verantwortlichkeit fachlich prüfen. Keine echten Kundendaten in der Testphase.</li><li>Lesbarkeit, Druckgröße, Kontrast und Zieladresse mit einem echten Mobiltelefon am endgültigen Aufstellort prüfen.</li><li>Den vorgesehenen Kundenweg, Datenschutz und gegebenenfalls Einwilligungen separat abstimmen. Kein Tracking enthalten.</li><li>Ausgangswert, Messzeitraum und Erfolgskriterium gemeinsam definieren; erst danach Entscheidung über die Umsetzung.</li></ol><p><strong>Preis: nach Abstimmung.</strong> Kein verbindliches Angebot, kein Auftrag oder Freigabenachweis.</p></section>'+
 '<footer><p class="hash">Exakte Projekt-Quellversion: '+source_sha256+'</p><p class="hash">Exakte SVG-Version: '+svg_sha256+'</p><p class="hash">Katalogidee-Version: '+idea_sha256+'</p><p>Lokale SHA-256-Prüfsummen, keine Signatur. Keine externe Ausführung. QR-Erzeugung im Studio: Kazuhiko Arase (MIT) / qrcode-terminal Vendor (Apache-2.0).</p></footer></main></body></html>';
 return {source_sha256,svg_sha256,idea_sha256,html,external_effect:false,publish_authorized:false,execution_authorized:false};
}

/* User-controlled portable QR -> Website Builder handoff. No browser storage,
 * automatic publishing or activation of the old QR target. Local checksum
 * integrity binds the exact project, selected catalog projection and draft. */
const WEB_SCHEMA='mos-qr-website-brief-v1';
const WEB_KEYS=['schema','status','source_project_json','source_sha256','idea','idea_sha256','page','integrity_sha256','external_effect','publish_authorized','execution_authorized'];
const IDEA_KEYS=['id','category','title','format','experience','measure'];
const webFail=()=>{throw Error('QR-Webseitenübergabe ungültig oder verändert.');};
function assertWebsitePrivacy(p){
 const u=new URL(p.target_url);
 if(u.href.includes('?')||u.href.includes('#')||obviousContact(decodeURIComponent(u.pathname))||[p.brand,p.headline].some(obviousContact))throw Error('Für die Übergabe eine HTTPS-Zielseite ohne Parameter oder Fragment und Angaben ohne Kontakt-/Personendaten verwenden.');
}
function websiteIdea(entry,id,strict=false){
 if(!entry||entry.id!==id||(strict&&!exact(entry,IDEA_KEYS))||!IDEA_KEYS.slice(1).every(k=>text(entry[k],250)&&entry[k].trim()&&!obviousContact(entry[k])))webFail();
 return Object.fromEntries(IDEA_KEYS.map(k=>[k,entry[k]]));
}
function qrWebsitePage(p,idea){
 // The catalog describes an intended workflow, not an actual customer need
 // or measured benefit. Keep the URL out of the generated page altogether.
 return validatePage({
  brand:p.brand.trim()||'Musterbetrieb',headline:p.headline.trim()||idea.title,
  subheadline:'Geplanter QR-Kontaktpunkt: '+idea.title+'. Lokaler, unveröffentlichter Entwurf zur gemeinsamen Prüfung.',
  problem:'Ausgangslage noch gemeinsam klären: Welche Informationen und welcher Ablauf werden für '+idea.title+' tatsächlich benötigt?',
  solution:'Vorgesehener Ablauf laut ausgewählter Idee: '+idea.experience+'. Konkrete Zielseite und Kontaktweg sind noch zu prüfen.',
  offer:'Unverbindlicher Pilotentwurf. Preis und Leistungsumfang nach Abstimmung. Keine Kontakt-, Bestell-, Buchungs- oder Trackingfunktion. QR-Zieladresse nicht verbunden oder geprüft.',
  cta:'Konzept ansehen',theme:p.theme==='dark'?'midnight':p.theme==='warm'?'forest':'light',layout:'funnel',
  benefits:['Ziel: relevante Informationen verständlich bereitstellen','Ziel: vorgesehenen Ablauf nachvollziehbar darstellen','Messgröße separat abstimmen: '+idea.measure]
 });
}
async function websitePacket(raw,entry,strict=false){
 const p=projectFromRaw(raw);assertWebsitePrivacy(p);
 const idea=websiteIdea(entry,p.idea_id,strict),page=qrWebsitePage(p,idea);
 const body={schema:WEB_SCHEMA,status:'local_website_draft',source_project_json:raw,source_sha256:await hash(raw),idea,idea_sha256:await hash(JSON.stringify(idea)),page,
  external_effect:false,publish_authorized:false,execution_authorized:false};
 return {...body,integrity_sha256:await hash(JSON.stringify(body))};
}
export async function buildTouchpointWebsite(raw,lookupIdea){
 if(typeof lookupIdea!=='function')webFail();
 const p=projectFromRaw(raw);return websitePacket(raw,lookupIdea(p.idea_id));
}
export async function readTouchpointWebsite(raw){
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>16000)webFail();
 const v=JSON.parse(raw);
 if(!exact(v,WEB_KEYS)||v.schema!==WEB_SCHEMA||v.status!=='local_website_draft'||v.external_effect!==false||v.publish_authorized!==false||v.execution_authorized!==false)webFail();
 const verified=await websitePacket(v.source_project_json,v.idea,true);
 if(JSON.stringify(v)!==JSON.stringify(verified)||JSON.stringify(v,null,2)!==raw)webFail();
 return {page:verified.page,sourceSha256:verified.source_sha256,ideaSha256:verified.idea_sha256,integritySha256:verified.integrity_sha256};
}
