// Isolated server-side candidate for Core #675/#680. No network, runtime wiring,
// default credentials, v1 fallback or automatic retry.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const hex=/^[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const record=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const fields=new Set(['topic','audience','problem','solution','offer','benefits','steps','pageGoal','businessType']);
const deny=()=>{throw Error('Native V2 response rejected; no automatic retry')};
const exact=(v,keys)=>record(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const id=v=>typeof v==='string'&&uuid.test(v);
const sameId=(a,b)=>id(a)&&id(b)&&a.toLowerCase()===b.toLowerCase();

// Customer-only policy is stricter than the generic Core landing-page validator.
const customerDraft=p=>record(p)&&p.payload_type==='landing_page_draft_v1'&&
 p.draft_status==='DRAFT_ONLY'&&['lead','booking','waitlist'].includes(p.page_goal)&&
 ['b2b','b2c'].includes(p.business_type)&&p.offer_ref===null&&p.claims_verified===false&&
 p.contains_ai_generated_content===false&&exact(p.legal,['imprint_url','privacy_url','withdrawal_url','order_on_page'])&&
 p.legal.imprint_url===null&&p.legal.privacy_url===null&&p.legal.withdrawal_url===null&&p.legal.order_on_page===false&&
 ['social_proof','trust_facts','faq'].every(k=>Array.isArray(p[k])&&p[k].length===0)&&
 !Object.hasOwn(p,'ab_variant')&&!Object.hasOwn(p,'conversion_goal');

// requestRaw must be the exact locally generated and authorized request bytes.
// validateDraft must be a trusted server-side full payload validator, not a
// customer argument. This verifier never grants customer authority.
export function verifyJournalReply({requestRaw,responseRaw,signature,secret,now,expiresAt,validateDraft}){
 if(typeof requestRaw!=='string'||typeof responseRaw!=='string'||
    Buffer.byteLength(requestRaw)>16384||Buffer.byteLength(responseRaw)>131072||
    typeof secret!=='string'||!hex.test(secret)||typeof signature!=='string'||!hex.test(signature)||
    !Number.isSafeInteger(now)||!Number.isSafeInteger(expiresAt)||now>=expiresAt)deny();
 const expected=createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:response\n'+responseRaw).digest();
 if(!timingSafeEqual(Buffer.from(signature,'hex'),expected))deny();
 let q,r;try{q=JSON.parse(requestRaw);r=JSON.parse(responseRaw)}catch{deny()}
 if(!exact(q,['version','requestId','issuedAt','tenantId','orderId','approvalId','input'])||
    q.version!==2||![q.requestId,q.tenantId,q.orderId,q.approvalId].every(id)||!record(q.input)||
    !Number.isSafeInteger(q.issuedAt)||q.issuedAt>now||now-q.issuedAt>30000||
    !exact(r,['version','requestId','issuedAt','requestHash','result'])||
    r.version!==2||r.requestId!==q.requestId||r.issuedAt!==q.issuedAt||
    r.requestHash!=='sha256:'+createHash('sha256').update(requestRaw).digest('hex')||!record(r.result))deny();
 const result=r.result;
 if(['blocked','in_progress','unavailable'].includes(result.kind)){
  if(!exact(result,['kind']))deny();
  return {kind:result.kind};
 }
 if(!exact(result,['kind','resultRef','outcome','replayed'])||result.kind!=='ready'||
    !id(result.resultRef)||typeof result.replayed!=='boolean')deny();
 const o=result.outcome;
 if(!record(o)||!sameId(o.tenantId,q.tenantId)||!sameId(o.orderId,q.orderId)||!sameId(o.approvalId,q.approvalId))deny();
 const scope={tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId};
 let outcome;
 if(o.status==='needs_input'){
  if(!exact(o,['status','tenantId','orderId','approvalId','questions'])||
     !Array.isArray(o.questions)||o.questions.length<1||o.questions.length>9||
     o.questions.some(x=>!exact(x,['field','text'])||!fields.has(x.field)||typeof x.text!=='string'||!x.text.trim()||x.text.length>500)||
     new Set(o.questions.map(x=>x.field)).size!==o.questions.length)deny();
  outcome={status:o.status,...scope,questions:o.questions.map(x=>({field:x.field,text:x.text}))};
 }else{
  if(!exact(o,['status','tenantId','orderId','approvalId','productionReady','reviewRequired','payload'])||
     o.status!=='draft_ready'||o.productionReady!==false||o.reviewRequired!==true||
     !customerDraft(o.payload)||typeof validateDraft!=='function'||validateDraft(structuredClone(o.payload))!==true)deny();
  outcome={status:o.status,...scope,productionReady:false,reviewRequired:true,payload:o.payload};
 }
 return {kind:'ready',resultRef:result.resultRef,replayed:result.replayed,outcome};
}

// Server-only projection for the existing native customer UI. Verification must
// finish first; request identity is read from the signed, correlated bytes,
// never from a browser-supplied result or a separate caller scope.
export function verifyJournalUiReply(options){
 const result=verifyJournalReply(options);
 if(result.kind!=='ready')return {kind:result.kind};
 const request=JSON.parse(options.requestRaw);
 return {kind:'ready',resultRef:result.resultRef,replayed:result.replayed,
  outcome:{...result.outcome,requestId:request.requestId}};
}
