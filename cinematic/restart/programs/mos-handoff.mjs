// Program → MASCHINE OS handoff envelope (browser + node, no network, no secrets).
// The page only PREPARES a draft-only request. Signing (HMAC) and transport stay
// server-side in ../customer/jarvis-v2-request.mjs + jarvis-v2-gateway-runtime.mjs,
// which require a persisted order, an operator approval and an enabled V2 gateway.
// Capability IDs are the tenant draft allowlist of ../customer/jarvis-bridge-contract.mjs
// and exist as capability names in MASCHINE OS (maschine-ui-pro).
export const PROGRAM_CAPABILITIES=Object.freeze({
 'automation-studio':'automation.workflow_draft.generate',
 'controlling':'budget.plan.save',
 'crm':'outreach.draft.generate',
 'logistics-workbench':'automation.workflow_draft.generate',
 'ramp-register':'automation.workflow_draft.generate',
 'sections-studio':'landing_page.draft.generate',
 'website-builder':'landing_page.draft.generate'
});
export const HANDOFF_KIND='mos.program.handoff';
export const MAX_REQUEST_BYTES=16384;
export const FUNNEL_LOCAL_NOTICE='Funnel-Übergabe ist noch nicht angebunden. Funnel lokal als HTML oder Projekt sichern; hier können nur Landingpage-Entwurfsanfragen vorbereitet werden.';
export const STATUS_PREPARED='Verbindung vorbereitet – Freigabe durch Betreiber nötig';
const MAX_DEPTH=8,MAX_GOAL=1500,MAX_STRING=4000,MAX_ITEMS=300;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const keyOk=/^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const deny=reason=>{throw Error('Übergabe abgelehnt: '+reason);};
const cleanText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
const ENVELOPE_KEYS=['version','kind','program','capabilityId','mode','effect','goal','input','issuedAt','requestId','integrity'];

// Plain JSON data only: no functions, no prototypes, bounded depth/size.
function cleanValue(v,depth){
 if(depth>MAX_DEPTH)deny('Daten zu tief verschachtelt');
 if(v===null||typeof v==='boolean')return v;
 if(typeof v==='number'){if(!Number.isFinite(v))deny('ungültige Zahl');return v;}
 if(typeof v==='string'){if(v.length>MAX_STRING||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v))deny('ungültiger Text');return v;}
 if(Array.isArray(v)){if(v.length>MAX_ITEMS)deny('zu viele Einträge');return v.map(x=>cleanValue(x,depth+1));}
 if(typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype){
  const out={};
  for(const [k,x] of Object.entries(v)){if(!keyOk.test(k))deny('ungültiger Feldname');out[k]=cleanValue(x,depth+1);}
  return out;
 }
 return deny('nicht unterstützter Datentyp');
}
// Canonical JSON: sorted object keys, so the hash is independent of property order.
export function canonicalJson(v){
 if(Array.isArray(v))return '['+v.map(canonicalJson).join(',')+']';
 if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalJson(v[k])).join(',')+'}';
 return JSON.stringify(v);
}
async function sha256(text){
 const subtle=globalThis.crypto?.subtle;
 if(!subtle)deny('Prüfsumme in dieser Umgebung nicht verfügbar (sichere Verbindung nötig)');
 const buf=await subtle.digest('SHA-256',new TextEncoder().encode(text));
 return 'sha256:'+[...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
const unsigned=e=>Object.fromEntries(ENVELOPE_KEYS.filter(k=>k!=='integrity').map(k=>[k,e[k]]));

export async function buildHandoffRequest({program,goal,input,now,requestId}){
 if(!Object.hasOwn(PROGRAM_CAPABILITIES,program))deny('unbekanntes Programm');
 if(!cleanText(goal,MAX_GOAL))deny('Ziel fehlt oder ist ungültig');
 if(!Number.isSafeInteger(now)||now<=0)deny('ungültige Zeit');
 if(typeof requestId!=='string'||!uuid.test(requestId))deny('ungültige Anfrage-ID');
 if(input===null||typeof input!=='object'||Array.isArray(input))deny('Programmdaten fehlen');
 // A four-step funnel is not a landing page. V2 signing currently accepts landing drafts only.
 if(program==='website-builder'&&input?.design?.layout==='funnel')deny(FUNNEL_LOCAL_NOTICE);
 const body={version:2,kind:HANDOFF_KIND,program,capabilityId:PROGRAM_CAPABILITIES[program],mode:'draft_only',effect:'none',goal:goal.trim(),input:cleanValue(input,0),issuedAt:new Date(now).toISOString(),requestId:requestId.toLowerCase()};
 const canonical=canonicalJson(body);
 if(new TextEncoder().encode(canonical).length>MAX_REQUEST_BYTES)deny('Daten zu groß für eine Übergabe (max. 16 KB)');
 return Object.freeze({...body,integrity:await sha256(canonical)});
}

// Re-validates a (possibly re-imported or edited) envelope; any change breaks it.
export async function verifyHandoffRequest(e){
 if(e===null||typeof e!=='object'||Array.isArray(e))deny('keine Anfrage');
 const keys=Object.keys(e);
 if(keys.length!==ENVELOPE_KEYS.length||!ENVELOPE_KEYS.every(k=>Object.hasOwn(e,k)))deny('unerwartete Felder');
 if(e.version!==2||e.kind!==HANDOFF_KIND||e.mode!=='draft_only'||e.effect!=='none')deny('kein reiner Entwurf');
 if(PROGRAM_CAPABILITIES[e.program]!==e.capabilityId)deny('Fähigkeit passt nicht zum Programm');
 if(typeof e.issuedAt!=='string'||!Number.isFinite(Date.parse(e.issuedAt)))deny('ungültige Zeit');
 const rebuilt=await buildHandoffRequest({program:e.program,goal:e.goal,input:e.input,now:Date.parse(e.issuedAt),requestId:e.requestId});
 if(canonicalJson(unsigned(rebuilt))!==canonicalJson(unsigned(e)))deny('Inhalt nicht kanonisch');
 if(rebuilt.integrity!==e.integrity)deny('Prüfsumme stimmt nicht – Anfrage wurde verändert');
 return true;
}

// The program pages have no transport (CSP connect-src 'none'). The status is
// therefore never "sent"; a configured gateway still needs the operator's release.
export function handoffStatus(gateway={}){
 const enabled=gateway?.enabled===true&&gateway?.operatorApproved===true;
 return Object.freeze({sent:false,state:enabled?'awaiting_server_signature':'operator_approval_required',label:STATUS_PREPARED,detail:enabled?'Der Betreiber hat die Verbindung freigegeben. Die Anfrage wird erst serverseitig signiert und übertragen – diese Seite sendet nichts.':'Die Maschine-OS-Verbindung ist auf dieser Plattform noch nicht freigeschaltet. Die Anfrage wurde nur lokal vorbereitet und geprüft. Nichts wurde gesendet, veröffentlicht oder ausgeführt.'});
}
export function newRequestId(){
 const c=globalThis.crypto;
 if(typeof c?.randomUUID!=='function')deny('Zufalls-ID nicht verfügbar');
 return c.randomUUID();
}

// Landing-page draft input in exactly the shape the server-side V2 signer accepts
// (../customer/jarvis-v2-request.mjs prepareJournalRequest): bounded plain text,
// no "<", ">" or control characters, benefits 3–5, steps 2–5, optional enums.
const LANDING_BOUNDS=Object.freeze({topic:90,audience:120,problem:700,solution:900,offer:600});
const landingText=(v,max)=>{
 if(typeof v!=='string')return '';
 const s=v.replace(/[<>\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim();
 return s.length<=max?s:s.slice(0,max-1).trimEnd()+'…';
};
export function landingDraftInput({topic,audience,problem,solution,offer,benefits=[],steps=[],pageGoal,businessType}={}){
 const out={};
 for(const [k,max] of Object.entries(LANDING_BOUNDS)){const s=landingText({topic,audience,problem,solution,offer}[k],max);if(s)out[k]=s;}
 if(!out.topic)deny('Thema der Seite fehlt');
 const list=(v,min)=>{const a=(Array.isArray(v)?v:[]).map(x=>landingText(x,180)).filter(Boolean).slice(0,5);return a.length>=min?a:[];};
 const b=list(benefits,3),st=list(steps,2);
 if(b.length)out.benefits=b;
 if(st.length)out.steps=st;
 if(['lead','booking','waitlist'].includes(pageGoal))out.pageGoal=pageGoal;
 if(['b2b','b2c'].includes(businessType))out.businessType=businessType;
 return out;
}
