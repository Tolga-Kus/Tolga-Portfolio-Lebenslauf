// Disposable trusted server adapter; not a hosted route or approval issuer.
import {createHash} from 'node:crypto';
const issueSql='select intent_id from customer_private.ci_v2_pending_intent_issue($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::bigint,$7::text,$8::text)';
const readSql='select * from customer_private.ci_v2_pending_intent_read($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5::uuid,$6::bigint,$7::text,$8::text,$9::uuid)';
const id=x=>typeof x==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(x);
const bare=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const tagged=x=>typeof x==='string'&&/^sha256:[a-f0-9]{64}$/.test(x);
const time=x=>{if(typeof x==='string'&&/^[0-9]+$/.test(x))x=Number(x);if(!Number.isSafeInteger(x)||x<=0)throw Error('PENDING_INTENT_UNCONFIRMED');return x};
const hash=x=>createHash('sha256').update(x).digest('hex');
const keys=['tenantId','userId','sessionId','orderId','approvalId','requestId','missionId','resultRef','intentId','stepIndex','approvedInputHash','coreCommit','grantEvidenceHash'];
const exact=(x,k)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.keys(x).length===k.length&&k.every(y=>Object.hasOwn(x,y));
const deny=()=>{throw Error('PENDING_INTENT_UNCONFIRMED')};
const same=(x,y)=>exact(x,keys)&&exact(y,keys)&&keys.every(k=>x[k]===y[k]);
// Caller independently authenticates exact scope and grant. No parameters from
// browser beyond a server-selected original source context; no mission/step inputs.
export function makePendingIntentReview({query,authenticatedScope,now=Date.now}={}){
 const sk=['tenantId','orderId','userId','sessionId','approvalId','expiresAt','qualifiedCommit','grantHash'];
 if(typeof query!=='function'||typeof now!=='function'||!exact(authenticatedScope,sk))deny();
 const s=Object.freeze({...authenticatedScope});
 if(!sk.slice(0,5).every(k=>id(s[k]))||!Number.isSafeInteger(s.expiresAt)||!/^[a-f0-9]{40}$/.test(s.qualifiedCommit)||!tagged(s.grantHash))deny();
 const args=[s.tenantId,s.orderId,s.userId,s.sessionId,s.approvalId,s.expiresAt,s.qualifiedCommit,s.grantHash];
 const current=()=>{const t=now();if(!Number.isSafeInteger(t)||t>=s.expiresAt)deny();return t};
 async function read(intentId){
  const at=current();if(!id(intentId))deny();
  const result=await query(readSql,[...args,intentId]);if(result?.rows?.length!==1)deny();
  const r=result.rows[0],binding=r.binding,after=current();
  if(!exact(binding,keys)||!keys.slice(0,9).every(k=>id(binding[k]))||binding.approvalId!==s.approvalId||binding.requestId!==s.approvalId||
   !['tenantId','orderId','userId','sessionId'].every(k=>binding[k]===s[k])||binding.intentId!==intentId||binding.missionId===s.orderId||binding.missionId===s.approvalId||
   !Number.isSafeInteger(binding.stepIndex)||binding.stepIndex<0||binding.stepIndex>10000||!bare(binding.approvedInputHash)||
   binding.coreCommit!==s.qualifiedCommit||!bare(binding.grantEvidenceHash)||'sha256:'+binding.grantEvidenceHash!==s.grantHash||
   r.active_owner!==true||r.protocol_version!==2||r.capability!=='landing_page.draft.generate'||r.grant_enabled!==true||r.intent_state!=='pending_review'||after<at)deny();
  const inputBytes=Buffer.from(r.input_bytes),outcomeBytes=Buffer.from(r.outcome_bytes);
  if(hash(inputBytes)!==binding.approvedInputHash||inputBytes.length>16384||outcomeBytes.length>65536)deny();
  const outcome=JSON.parse(outcomeBytes.toString('utf8'));
  if(outcome.resultRef!==binding.resultRef||outcome.requestId!==binding.requestId||outcome.approvalId!==binding.approvalId||outcome.tenantId!==binding.tenantId||outcome.orderId!==binding.orderId||outcome.status!=='draft_ready')deny();
  const grantCheckedAt=time(r.grant_checked_ms),sessionExpiresAt=time(r.session_expires_ms),approvalExpiresAt=time(r.approval_expires_ms),grantExpiresAt=time(r.grant_expires_ms),intentExpiresAt=time(r.intent_expires_ms);
  if(grantCheckedAt>after||grantCheckedAt+86400000<=after||[sessionExpiresAt,approvalExpiresAt,grantExpiresAt,intentExpiresAt].some(x=>x<=after)||sessionExpiresAt>s.expiresAt||intentExpiresAt>Math.min(sessionExpiresAt,approvalExpiresAt,grantExpiresAt,grantCheckedAt+86400000))deny();
  return {binding:Object.freeze({...binding}),activeOwner:true,protocolVersion:2,capability:r.capability,grantEnabled:true,grantCheckedAt,sessionExpiresAt,approvalExpiresAt,grantExpiresAt,intentExpiresAt,intentState:'pending_review',inputBytes,outcomeBytes};
 }
 return Object.freeze({async issue(){
  const at=current();const result=await query(issueSql,args);const end=current();
  if(end<at||result?.rows?.length!==1||!id(result.rows[0].intent_id))deny();
  return read(result.rows[0].intent_id);
 },async readVerifiedSource(wanted){
  if(!exact(wanted,keys)||!id(wanted.intentId))deny();const row=await read(wanted.intentId);if(!same(row.binding,wanted))deny();return row;
 }});
}
