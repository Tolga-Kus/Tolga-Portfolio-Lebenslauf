// Isolated transport candidate. No runtime registration or default fetch.
// Trusted server supplies verified step/authority, full validator, and transport.
// The Core V2 endpoint is not deployed; never fall back to V1.
import {prepareJournalRequest} from './jarvis-v2-request.mjs';
import {verifyJournalReply,verifyJournalUiReply} from './jarvis-v2-response.mjs';
const core='auhccyenplvtcxxjicjg';
const endpoint='https://'+core+'.supabase.co/functions/v1/customer-jarvis-draft-v2';
const deny=()=>{throw Error('Native V2 transport not confirmed; no automatic retry')};
const max=131072;
async function boundedBody(response){
 if(!response.body)deny();
 const reader=response.body.getReader(),chunks=[];let size=0;
 try{
  while(true){
   const next=await reader.read();if(next.done)break;
   size+=next.value.byteLength;if(size>max){await reader.cancel();deny()}
   chunks.push(Buffer.from(next.value));
  }
 }finally{reader.releaseLock()}
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));
}
export function makeJournalTransport({enabled=false,projectRef,secret,upstream,authorize,validateDraft,now=Date.now}={}){
 const available=enabled===true&&projectRef===core&&typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret)&&
 typeof upstream==='function'&&typeof authorize==='function'&&typeof validateDraft==='function'&&typeof now==='function';
 async function exchange(stepId,customerView){
  if(!available||typeof stepId!=='string'||!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(stepId))deny();
  try{
   const first=structuredClone(await authorize(stepId));
   if(!first||first.step?.requestId!==stepId)deny();
   const prepared=prepareJournalRequest({...first,now:now(),secret});
   const response=await upstream(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-mos-customer-signature':prepared.signature},
    body:prepared.requestRaw,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(response.status!==200||response.headers.get('content-type')?.split(';')[0]!=='application/json')deny();
   const signature=response.headers.get('x-mos-customer-signature')||'';
   if(!/^[a-f0-9]{64}$/.test(signature))deny();
   const responseRaw=await boundedBody(response);
   // Independent authority read after I/O: revoked or changed approvals,
   // grants, step inputs or goals cannot yield a customer-visible result.
   const last=structuredClone(await authorize(stepId));
   if(!last||last.step?.requestId!==stepId)deny();
   const rechecked=prepareJournalRequest({...last,now:now(),secret});
   const a=JSON.parse(prepared.requestRaw),b=JSON.parse(rechecked.requestRaw);
   if(a.tenantId!==b.tenantId||a.orderId!==b.orderId||a.approvalId!==b.approvalId||
    first.step.inputHash!==last.step.inputHash||first.order.goal!==last.order.goal||
    first.approval.userId!==last.approval.userId||prepared.expiresAt!==rechecked.expiresAt)deny();
   const verify=customerView?verifyJournalUiReply:verifyJournalReply;
   return verify({...prepared,responseRaw,signature,secret,now:now(),validateDraft});
  }catch{deny()}
 }
 return {available,exchange:stepId=>exchange(stepId,false),exchangeForUi:stepId=>exchange(stepId,true)};
}
