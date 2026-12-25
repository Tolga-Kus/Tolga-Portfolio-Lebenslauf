// QR Touchpoint → local manual review transfer. Integrity only, never authority or a target reachability check.
import {validateWorkflow} from './automation-studio.mjs';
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
