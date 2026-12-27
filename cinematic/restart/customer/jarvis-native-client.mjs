// V94 server-only counterpart to the native Core customer-jarvis-draft endpoint.
// Dedicated secret, never a customer or owner bearer token. No auto retry.
import {createHmac,randomUUID,timingSafeEqual} from 'node:crypto';
import {buildJarvisHandoff} from './jarvis-bridge-contract.mjs';
const HEX=/^[a-f0-9]{64}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const fields=new Set(['topic','audience','problem','solution','offer','benefits','steps','pageGoal','businessType']);
const deny=()=>{throw Error('Native Jarvis-Antwort nicht bestätigt. Keine automatische Wiederholung.')};
const sign=(secret,direction,raw)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v1:'+direction+'\n'+raw).digest('hex');
async function readBounded(response){
 if(!response.body)deny();
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>65536){await reader.cancel();deny()}chunks.push(Buffer.from(r.value))}}
 finally{reader.releaseLock()}
 return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
}
export function makeNativeJarvisClient({env=process.env,upstream=fetch,now=Date.now,makeId=randomUUID}={}){
 const ref=env.CUSTOMER_JARVIS_CORE_PROJECT_REF||'',secret=env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET||'';
 // Server configuration only, project must be explicitly verified as the Core project.
 // The existing dedicated customer project is not a valid Core destination.
 const enabled=env.CUSTOMER_JARVIS_NATIVE_ENABLED==='true'&&env.CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED==='true'&&/^[a-z0-9]{20}$/.test(ref)&&ref!=='nflwfylmyhyxsdozkkwy'&&HEX.test(secret);
 const endpoint='https://'+ref+'.supabase.co/functions/v1/customer-jarvis-draft';
 return {available:enabled,async exchange({order,approval,capability,input}){
  if(!enabled)deny();
  const issuedAt=now(),handoff=buildJarvisHandoff({order,approval,capability,now:issuedAt});
  if(handoff.capabilityId!=='landing_page.draft.generate'||!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!fields.has(k)))deny();
  const requestId=makeId();if(!uuid.test(requestId))deny();
  const authority={tenantId:handoff.tenantId,orderId:handoff.orderId,approvalId:handoff.approvalId,goal:handoff.goal,capabilityId:handoff.capabilityId,mode:handoff.mode,expiresAt:handoff.expiresAt,approved:true,tenantVerified:true,capabilityVerified:true};
  const raw=JSON.stringify({version:1,requestId,issuedAt,authority,input});
  if(Buffer.byteLength(raw)>16384)deny();
  const r=await upstream(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-mos-customer-signature':sign(secret,'request',raw)},body:raw,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  if(!r.ok||r.headers.get('content-type')?.split(';')[0]!=='application/json')deny();
  const received=r.headers.get('x-mos-customer-signature')||'';if(!HEX.test(received))deny();
  const response=await readBounded(r),expected=sign(secret,'response',response);
  if(!timingSafeEqual(Buffer.from(received,'hex'),Buffer.from(expected,'hex')))deny();
  const v=JSON.parse(response);
  if(v?.version!==1||v.requestId!==requestId||v.issuedAt!==issuedAt||now()>=handoff.expiresAt||now()-issuedAt>30000)deny();
  const o=v.outcome;
  if(!o||o.status==='blocked'||o.tenantId!==authority.tenantId||o.orderId!==authority.orderId||o.approvalId!==authority.approvalId)deny();
  if(o.status==='needs_input'){
   if(!Array.isArray(o.questions)||!o.questions.length||o.questions.length>9||new Set(o.questions.map(q=>q.field)).size!==o.questions.length||o.questions.some(q=>!fields.has(q.field)||typeof q.text!=='string'||q.text.length<1||q.text.length>500))deny();
   return {status:o.status,questions:o.questions.map(q=>({field:q.field,text:q.text})),tenantId:o.tenantId,orderId:o.orderId,approvalId:o.approvalId,requestId};
  }
  if(o.status!=='draft_ready'||o.reviewRequired!==true||o.productionReady!==false||o.payload?.payload_type!=='landing_page_draft_v1'||o.payload.draft_status!=='DRAFT_ONLY'||o.payload.offer_ref!==null||o.payload.claims_verified!==false||o.payload.legal?.order_on_page!==false||o.payload.legal?.imprint_url!==null||o.payload.legal?.privacy_url!==null||o.payload.legal?.withdrawal_url!==null)deny();
  return {status:o.status,payload:o.payload,reviewRequired:true,productionReady:false,tenantId:o.tenantId,orderId:o.orderId,approvalId:o.approvalId,requestId};
 }};
}
