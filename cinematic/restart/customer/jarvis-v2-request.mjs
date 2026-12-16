// Server-only V2 request preparation; no transport, retry, queue or credentials in output.
// Caller resolves current persisted membership, order, approval, grant and immutable
// step ID/input independently. Never accept these objects from browser JSON.
import {createHmac,createHash} from 'node:crypto';
import {buildJarvisHandoff} from './jarvis-bridge-contract.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const hex=/^[a-f0-9]{64}$/;
const bounds={topic:90,audience:120,problem:700,solution:900,offer:600};
const text=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\x00-\x1f]/.test(v);
const deny=()=>{throw Error('Native V2 request rejected')};
export function prepareJournalRequest({order,approval,capability,step,input,now,secret}){
 const h=buildJarvisHandoff({order,approval,capability,now});
 if(h.capabilityId!=='landing_page.draft.generate'||!step||typeof step.requestId!=='string'||!uuid.test(step.requestId)||
    step.tenantId!==h.tenantId||step.orderId!==h.orderId||step.approvalId!==h.approvalId||
    typeof secret!=='string'||!hex.test(secret)||!input||typeof input!=='object'||Array.isArray(input))deny();
 const clean={};
 for(const [k,v] of Object.entries(input)){
  if(Object.hasOwn(bounds,k)){if(v!==''&&!text(v,bounds[k]))deny();clean[k]=v;}
  else if(k==='benefits'||k==='steps'){
   if(!Array.isArray(v)||v.length>5||v.length!==0&&v.length<(k==='benefits'?3:2)||!v.every(x=>text(x,180)))deny();
   clean[k]=[...v];
  }else if(k==='pageGoal'&&['lead','booking','waitlist'].includes(v)||k==='businessType'&&['b2b','b2c'].includes(v))clean[k]=v;
  else deny();
 }
 // Immutable input binding is canonical across property order. Step hash must
 // originate from trusted durable storage, not be recomputed from a browser retry.
 const canonical=JSON.stringify(Object.fromEntries(Object.keys(clean).sort().map(k=>[k,clean[k]])));
 const inputHash='sha256:'+createHash('sha256').update(canonical).digest('hex');
 if(step.inputHash!==inputHash)deny();
 const raw=JSON.stringify({version:2,requestId:step.requestId,issuedAt:now,tenantId:h.tenantId,orderId:h.orderId,approvalId:h.approvalId,input:clean});
 if(Buffer.byteLength(raw)>16384)deny();
 return {requestRaw:raw,signature:createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:request\n'+raw).digest('hex'),expiresAt:h.expiresAt};
}
