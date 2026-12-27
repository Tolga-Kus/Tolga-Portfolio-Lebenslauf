// Local, review-only explicit approval handshake. No route, DB adapter, actual
// approval issuer, grant, storage, signing service or production registration.
// The two readers must be trusted server-side, independently authenticated,
// never request JSON or structurally asserted caller authority.
import {createHash,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {makeTrustedMurmurLandingPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
import {qualifyPrivateArtifactBytes} from './jarvis-v2-private-artifact-contract.mjs';

const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const sha=/^[a-f0-9]{64}$/;
const commit=/^[a-f0-9]{40}$/;
const hash=b=>createHash('sha256').update(b).digest('hex');
const encode=v=>Buffer.from(JSON.stringify(v),'utf8');
const deny=()=>{throw Error('RENDER_REVIEW_UNCONFIRMED')};
const match=(v,re)=>typeof v==='string'&&re.test(v);
const integer=v=>Number.isSafeInteger(v)&&v>0;
const ids=['tenantId','userId','sessionId','orderId','approvalId','requestId','missionId','resultRef','intentId'];
const bindingKeys=[...ids,'stepIndex','approvedInputHash','coreCommit','grantEvidenceHash'];
const timeKeys=['sessionExpiresAt','approvalExpiresAt','grantExpiresAt','intentExpiresAt','grantCheckedAt'];
const exact=(v,ks)=>{
 if(!v||Object.getPrototypeOf(v)!==Object.prototype||Reflect.ownKeys(v).length!==ks.length)deny();
 const result={};
 for(const k of ks){const d=Object.getOwnPropertyDescriptor(v,k);if(!d?.enumerable||!Object.hasOwn(d,'value'))deny();result[k]=d.value}
 return result;
};
function binding(v){
 const b=exact(v,bindingKeys);
 if(!ids.every(k=>match(b[k],uuid))||b.approvalId!==b.requestId||b.intentId===b.approvalId||!Number.isSafeInteger(b.stepIndex)||b.stepIndex<0||b.stepIndex>10000||!match(b.coreCommit,commit)||![b.approvedInputHash,b.grantEvidenceHash].every(x=>match(x,sha)))deny();
 return Object.freeze(b);
}
const sameBinding=(a,b)=>bindingKeys.every(k=>a[k]===b[k]);
const equalHash=(a,b)=>match(a,sha)&&match(b,sha)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
function bytesCopy(v){
 if(!Buffer.isBuffer(v)||Object.getPrototypeOf(v)!==Buffer.prototype||v.length<2||v.length>16384)deny();
 return Buffer.from(v);
}
// The caller's readers independently establish current authenticated identity
// and current scoped V2 source, receipt, grant and separate pending intent.
// This in-memory fixture cannot establish any hosted repository or authority.
export function makeLocalRenderApprovalHandshake({readCurrentOwnerSession,readVerifiedSource,now=Date.now}={}){
 if(typeof readCurrentOwnerSession!=='function'||typeof readVerifiedSource!=='function'||typeof now!=='function')deny();
 const prep=makeTrustedMurmurLandingPreparer({readVerifiedSource,now});
 const reviews=new Map(),intents=new Map();
 let highWater=0;
 const time=()=>{const t=now();if(!integer(t)||t<highWater)deny();highWater=t;return t};
 async function currentOwner(wanted){
  const before=time(),current=exact(await readCurrentOwnerSession(wanted),['tenantId','userId','sessionId','activeOwner','sessionExpiresAt']),at=time();
  if(at<before||current.activeOwner!==true||!['tenantId','userId','sessionId'].every(k=>current[k]===wanted[k])||!integer(current.sessionExpiresAt)||current.sessionExpiresAt<=at)deny();
  return Object.freeze(current);
 }
 async function verified(wanted,token,previous){
  const owner=await currentOwner(wanted),before=time();
  const r=exact(await readVerifiedSource(wanted),['binding','activeOwner','protocolVersion','capability','grantEnabled','grantCheckedAt','sessionExpiresAt','approvalExpiresAt','grantExpiresAt','intentExpiresAt','intentState','inputBytes','outcomeBytes']);
  const at=time();
  if(at<before||!sameBinding(binding(r.binding),wanted)||r.activeOwner!==true||r.protocolVersion!==2||r.capability!=='landing_page.draft.generate'||r.grantEnabled!==true||r.intentState!=='pending_review'||r.sessionExpiresAt!==owner.sessionExpiresAt||
     !timeKeys.every(k=>integer(r[k]))||timeKeys.filter(k=>k!=='grantCheckedAt').some(k=>r[k]<=at)||r.grantCheckedAt>at||r.grantCheckedAt<=at-86400000)deny();
  const inputHash=hash(bytesCopy(r.inputBytes)),sourceOutcomeHash=hash(bytesCopy(r.outcomeBytes));
  if(!equalHash(inputHash,wanted.approvedInputHash))deny();
  const p=prep.inspect(token,wanted),{receiptHash,...receipt}=p.receipt;
  if(p.scope!=='local-faithful-landing-only'||p.renderApprovalIssued!==false||p.approvedInputHash!==inputHash||p.sourceOutcomeHash!==sourceOutcomeHash||receipt.approvedInputHash!==inputHash||receipt.sourceOutcomeHash!==sourceOutcomeHash||
     !equalHash(receiptHash,hash(encode(receipt)))||!equalHash(receipt.contentHash,hash(p.bytes))||receipt.bytes!==p.bytes.length||receipt.fullNative!==true||receipt.reviewOnly!==true||receipt.browserQa!=='not_run'||receipt.storage!=='none'||receipt.externalActions!==false||receipt.productionReady!==false||receipt.published!==false||
     receipt.scope?.tenantId!==wanted.tenantId||receipt.scope?.ownerId!==wanted.userId||receipt.scope?.requestId!==wanted.requestId||receipt.scope?.missionId!==wanted.missionId||receipt.scope?.stepIndex!==wanted.stepIndex)deny();
  const expires=Object.freeze(Object.fromEntries(timeKeys.map(k=>[k,r[k]])));
  if(previous&&(previous.sourceOutcomeHash!==sourceOutcomeHash||previous.renderReceiptHash!==receiptHash||previous.descriptor.contentHash!==receipt.contentHash||previous.descriptor.byteLength!==p.bytes.length||timeKeys.some(k=>expires[k]!==previous.expires[k])||previous.descriptor.renderApprovalExpiresAt<=at))deny();
  return {at,expires,sourceOutcomeHash,renderReceiptHash:receiptHash,receipt,bytes:Buffer.from(p.bytes)};
 }
 async function prepare(trustedBinding){
  const wanted=binding(trustedBinding);await currentOwner(wanted);
  const token=await prep.prepare(wanted);time();return token;
 }
 async function beginReview(trustedBinding,token){
  const wanted=binding(trustedBinding),v=await verified(wanted,token);
  const t=time();
  if(intents.has(wanted.intentId))deny();
  const renderApprovalId=randomUUID(),artifactId=randomUUID(),versionId=randomUUID();
  const sourceIds=new Set(ids.map(k=>wanted[k]));
  if(new Set([renderApprovalId,artifactId,versionId]).size!==3||[renderApprovalId,artifactId,versionId].some(x=>sourceIds.has(x)||reviews.has(x)))deny();
  const receipt=v.receipt;
  const descriptor=Object.freeze({schemaVersion:1,tenantId:wanted.tenantId,userId:wanted.userId,sessionId:wanted.sessionId,orderId:wanted.orderId,approvalId:wanted.approvalId,requestId:wanted.requestId,renderApprovalId,missionId:wanted.missionId,stepIndex:wanted.stepIndex,capabilityId:'landing_page.draft.generate',resultRef:wanted.resultRef,coreCommit:wanted.coreCommit,approvedInputHash:wanted.approvedInputHash,designId:receipt.template,registryVersion:1,designSourceCommit:receipt.designSource?.commit,registryReviewCommit:receipt.registryReviewCommit,registryManifestSha256:receipt.registryManifestSha256,renderReceiptHash:v.renderReceiptHash,artifactId,versionId,version:1,contentHash:receipt.contentHash,byteLength:v.bytes.length,mimeType:'text/html; charset=utf-8',approvalExpiresAt:v.expires.approvalExpiresAt,renderApprovalExpiresAt:Math.min(t+300000,v.expires.grantCheckedAt+86400000,...timeKeys.filter(k=>k!=='grantCheckedAt').map(k=>v.expires[k]))});
  // Same reviewed #206 byte/descriptor contract, local only. Neither passing it
  // nor issuing a challenge establishes a real render approval or storage.
  qualifyPrivateArtifactBytes({expected:descriptor,stored:descriptor,bytes:v.bytes,sessionExpiresAt:v.expires.sessionExpiresAt,now:t});
  const challenge=randomBytes(32).toString('hex'),challengeHash=hash(Buffer.from(challenge,'hex'));
  // Exact UTF8 envelope bytes with fixed field order. Never recanonicalize in
  // SQL/JS later; durable review must preserve and hash these identical bytes.
  const envelopeBytes=encode({schemaVersion:1,descriptor,sourceOutcomeHash:v.sourceOutcomeHash,intentId:wanted.intentId,grantEvidenceHash:wanted.grantEvidenceHash,challengeHash});
  const reviewDigest=hash(envelopeBytes);
  const rec=Object.freeze({wanted,token,descriptor,sourceOutcomeHash:v.sourceOutcomeHash,renderReceiptHash:v.renderReceiptHash,expires:v.expires,challengeHash,reviewDigest,envelopeBytes,phase:'pending_local_review',createdAt:t});
  // No await between uniqueness check and local publication of pending state.
  if(time()>=descriptor.renderApprovalExpiresAt)deny();
  reviews.set(renderApprovalId,rec);intents.set(wanted.intentId,renderApprovalId);
  return {reviewId:renderApprovalId,challenge,reviewDigest,envelopeBytes:Buffer.from(envelopeBytes),descriptor:{...descriptor},previewBytes:Buffer.from(v.bytes),state:rec.phase,localOnly:true,renderApprovalIssued:false};
 }
 function get(wanted,reviewId,phase){
  if(!match(reviewId,uuid))deny();
  const rec=reviews.get(reviewId);
  if(!rec||!sameBinding(rec.wanted,wanted)||rec.phase!==phase)deny();
  return rec;
 }
 const current=(reviewId,rec)=>{if(reviews.get(reviewId)!==rec)deny()};
 async function decide(trustedBinding,message){
  const wanted=binding(trustedBinding),m=exact(message,['reviewId','reviewDigest','challenge','decision']);
  if(!match(m.challenge,sha)||!['approve_render','reject_render'].includes(m.decision))deny();
  const rec=get(wanted,m.reviewId,'pending_local_review');
  if(!equalHash(m.reviewDigest,rec.reviewDigest)||!equalHash(hash(Buffer.from(m.challenge,'hex')),rec.challengeHash))deny();
  await verified(wanted,rec.token,rec);
  const decidedAt=time();current(m.reviewId,rec);
  if(decidedAt>=rec.descriptor.renderApprovalExpiresAt)deny();
  const decisionBytes=encode({schemaVersion:1,reviewId:m.reviewId,reviewDigest:rec.reviewDigest,decision:m.decision,decidedAt});
  const decisionDigest=hash(decisionBytes),phase=m.decision==='approve_render'?'approved_local_review':'rejected_local_review';
  // CAS on the exact immutable record: replay, concurrent decision or revoke
  // cannot use the challenge twice. No await before replacing it.
  if(time()>=rec.descriptor.renderApprovalExpiresAt)deny();
  reviews.set(m.reviewId,Object.freeze({...rec,phase,decidedAt,decisionDigest,decisionBytes}));
  return {reviewId:m.reviewId,reviewDigest:rec.reviewDigest,decisionDigest,decisionBytes:Buffer.from(decisionBytes),state:phase,localOnly:true,renderApprovalIssued:false};
 }
 async function claim(trustedBinding,message){
  const wanted=binding(trustedBinding),m=exact(message,['reviewId','reviewDigest','decisionDigest']);
  const rec=get(wanted,m.reviewId,'approved_local_review');
  if(!equalHash(m.reviewDigest,rec.reviewDigest)||!equalHash(m.decisionDigest,rec.decisionDigest))deny();
  const v=await verified(wanted,rec.token,rec),at=time();
  current(m.reviewId,rec);
  const p=qualifyPrivateArtifactBytes({expected:rec.descriptor,stored:rec.descriptor,bytes:v.bytes,sessionExpiresAt:v.expires.sessionExpiresAt,now:at});
  // Single local claim, not durable commit. Future SQL must repeat equivalent
  // identity, lock, digest, one-time decision, revocation and storage atomically.
  const claimedAt=time();if(claimedAt>=rec.descriptor.renderApprovalExpiresAt)deny();
  reviews.set(m.reviewId,Object.freeze({...rec,phase:'claimed_local_review',claimedAt}));
  return {reviewId:m.reviewId,reviewDigest:rec.reviewDigest,decisionDigest:rec.decisionDigest,descriptor:{...p.metadata},bytes:Buffer.from(p.bytes),artifactReceiptHash:p.receiptHash,state:'claimed_local_review',localOnly:true,renderApprovalIssued:false,storage:'none'};
 }
 async function revoke(trustedBinding,message){
  const wanted=binding(trustedBinding),m=exact(message,['reviewId','reviewDigest']);
  if(!match(m.reviewId,uuid))deny();
  const rec=reviews.get(m.reviewId);
  if(!rec||!sameBinding(rec.wanted,wanted)||!equalHash(m.reviewDigest,rec.reviewDigest))deny();
  // Revocation checks current authenticated live owner/session only, not the
  // now-expired source approval, grant or pending intent. It may still stop a
  // pending/approved review after source expiry. A claimed result is not undone.
  const liveOwner=await currentOwner(wanted);const revokedAt=time();current(m.reviewId,rec);
  if(revokedAt>=liveOwner.sessionExpiresAt)deny();
  if(rec.phase==='claimed_local_review')return {reviewId:m.reviewId,state:'claimed_local_review',revoked:false,rollback:false,localOnly:true};
  if(!['pending_local_review','approved_local_review'].includes(rec.phase))deny();
  reviews.set(m.reviewId,Object.freeze({...rec,phase:'revoked_local_review',revokedAt}));
  return {reviewId:m.reviewId,state:'revoked_local_review',revoked:true,rollback:false,localOnly:true};
 }
 return Object.freeze({prepare,beginReview,decide,claim,revoke});
}
