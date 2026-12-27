// Isolated transport candidate. No runtime registration or default fetch.
// Trusted server supplies verified step/authority, full validator, and transport.
// The Core V2 endpoint is not deployed; never fall back to V1.
import {createHash} from 'node:crypto';
import {prepareJournalRequest} from './jarvis-v2-request.mjs';
import {verifyJournalReply} from './jarvis-v2-response.mjs';
const core='auhccyenplvtcxxjicjg';
const endpoint='https://'+core+'.supabase.co/functions/v1/customer-jarvis-draft-v2';
const deny=()=>{throw Error('Native V2 transport not confirmed; no automatic retry')};
const max=131072;
const digest=value=>'sha256:'+createHash('sha256').update(value).digest('hex');
// Server-only brand: the public result shape is unchanged. Copies or mutated
// results have no proof. No raw bytes, secret, signature or bearer is retained.
const verified=new WeakMap();
const deepFreeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
export function verifiedExchangeProvenance(result){
 const entry=result&&typeof result==='object'&&verified.get(result);
 try{if(!entry||digest(JSON.stringify(result))!==entry.outcomeHash)return null;return entry.proof;}catch{return null;}
}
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
export function makeJournalTransport({enabled=false,projectRef,secret,upstream,authorize,validateDraft,now=Date.now,provenanceScope}={}){
 const proofScope=provenanceScope===undefined?null:Object.freeze({...provenanceScope});
 const available=enabled===true&&projectRef===core&&typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret)&&
 typeof upstream==='function'&&typeof authorize==='function'&&typeof validateDraft==='function'&&typeof now==='function';
 return {available,async exchange(stepId){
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
    first.approval.userId!==last.approval.userId||first.capability.evidenceHash!==last.capability.evidenceHash||prepared.expiresAt!==rechecked.expiresAt)deny();
   const verifiedAt=now();
   const result=verifyJournalReply({...prepared,responseRaw,signature,secret,now:verifiedAt,validateDraft});
   // Only an original (not journal replay), correlated ready response can
   // establish a new source proof. Legacy transport fixtures with no grant
   // digest retain their old response behavior, but never gain a proof.
   if(result.kind==='ready'&&result.replayed===false&&a.requestId===a.approvalId&&proofScope&&
      proofScope.userId===first.approval.userId&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(proofScope.sessionId??'')&&
      /^[a-f0-9]{40}$/.test(proofScope.qualifiedCommit??'')&&
      /^sha256:[a-f0-9]{64}$/.test(first.capability.evidenceHash??'')){
    const proof=Object.freeze({version:2,tenantId:a.tenantId,orderId:a.orderId,approvalId:a.approvalId,
     requestId:a.requestId,resultRef:result.resultRef,userId:first.approval.userId,coreProjectRef:projectRef,
     sessionId:proofScope.sessionId,qualifiedCommit:proofScope.qualifiedCommit,grantHash:first.capability.evidenceHash,requestSha256:digest(prepared.requestRaw),
     responseSha256:digest(responseRaw),requestIssuedAt:a.issuedAt,verifiedAt,
     approvedInputHash:first.step.inputHash,approvalExpiresAt:prepared.expiresAt});
    deepFreeze(result);verified.set(result,{proof,outcomeHash:digest(JSON.stringify(result))});
   }
   return result;
  }catch{deny()}
 }};
}
