import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeLocalRenderApprovalHandshake} from './jarvis-v2-render-approval-handshake.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000;
const denied=/RENDER_REVIEW_UNCONFIRMED|TRUSTED_RENDER_UNCONFIRMED|PRIVATE_ARTIFACT_UNCONFIRMED/;
function setup(){
 let at=t,reads=0,ownerReads=0,pause=null;const inputBytes=Buffer.from(JSON.stringify(pilotInput,null,1)),binding={tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),missionId:id(6),resultRef:id(7),intentId:id(8),stepIndex:1,approvedInputHash:hash(inputBytes),coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)};
 const owner={tenantId:binding.tenantId,userId:binding.userId,sessionId:binding.sessionId,activeOwner:true,sessionExpiresAt:t+1000};
 const outcome={status:'draft_ready',tenantId:binding.tenantId,orderId:binding.orderId,approvalId:binding.approvalId,requestId:binding.requestId,resultRef:binding.resultRef,productionReady:false,reviewRequired:true,payload:pilotPayload()};
 const row={binding:{...binding},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+1000,approvalExpiresAt:t+100,grantExpiresAt:t+1000,intentExpiresAt:t+1000,intentState:'pending_review',inputBytes,outcomeBytes:Buffer.from(JSON.stringify(outcome))};
 const readVerifiedSource=async wanted=>{reads++;assert.equal(wanted.tenantId,binding.tenantId);if(pause){const q=pause;pause=null;q.enter();await q.release.wait}return row};
 const readCurrentOwnerSession=async()=>{ownerReads++;return {...owner}};
 const h=makeLocalRenderApprovalHandshake({readCurrentOwnerSession,readVerifiedSource,now:()=>at});
 async function start(){return h.beginReview(binding,await h.prepare(binding))}
 const wait=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {wait:promise,resolve}};
 function pauseNext(){const entered=wait(),release=wait();pause={enter:entered.resolve,release};return {entered:entered.wait,resume:release.resolve}}
 return {h,binding,owner,row,outcome,start,pauseNext,get reads(){return reads},get ownerReads(){return ownerReads},setAt:v=>{at=v}};
}
const decision=(r,word='approve_render')=>({reviewId:r.reviewId,reviewDigest:r.reviewDigest,challenge:r.challenge,decision:word});
const claimMsg=(r,d)=>({reviewId:r.reviewId,reviewDigest:r.reviewDigest,decisionDigest:d.decisionDigest});
const revokeMsg=r=>({reviewId:r.reviewId,reviewDigest:r.reviewDigest});
test('explicit same-owner review, exact bytes and descriptor, single use; there is never a real render approval or storage',async()=>{
 const x=setup(),r=await x.start();
 assert.equal(r.state,'pending_local_review');assert.equal(r.renderApprovalIssued,false);assert.equal(r.descriptor.renderApprovalId,r.reviewId);assert.notEqual(r.reviewId,x.binding.approvalId);assert.notEqual(r.descriptor.artifactId,r.descriptor.versionId);assert.equal(r.descriptor.renderApprovalExpiresAt,t+100);
 assert.equal(hash(r.previewBytes),r.descriptor.contentHash);assert.equal(hash(r.envelopeBytes),r.reviewDigest);
 const env=JSON.parse(r.envelopeBytes.toString('utf8'));assert.deepEqual(Object.keys(env),['schemaVersion','descriptor','sourceOutcomeHash','intentId','grantEvidenceHash','challengeHash']);assert.deepEqual(env.descriptor,r.descriptor);assert.equal(env.sourceOutcomeHash,hash(x.row.outcomeBytes));assert.equal(env.challengeHash,hash(Buffer.from(r.challenge,'hex')));
 const htmlHash=r.descriptor.contentHash;
 // Mutating copies supplied for human review cannot alter the pending record.
 r.previewBytes.fill(0);r.envelopeBytes.fill(0);r.descriptor.contentHash='wrong';
 const d=await x.h.decide(x.binding,decision(r));assert.equal(d.state,'approved_local_review');assert.equal(d.renderApprovalIssued,false);assert.equal(hash(d.decisionBytes),d.decisionDigest);
 await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 d.decisionBytes.fill(0);
 await assert.rejects(()=>x.h.claim(x.binding,{...claimMsg(r,d),decisionDigest:'0'.repeat(64)}),denied);
 const c=await x.h.claim(x.binding,claimMsg(r,d));assert.equal(c.state,'claimed_local_review');assert.equal(c.storage,'none');assert.equal(c.renderApprovalIssued,false);assert.equal(hash(c.bytes),htmlHash);
 await assert.rejects(()=>x.h.claim(x.binding,claimMsg(r,d)),denied);
 assert.deepEqual(await x.h.revoke(x.binding,revokeMsg(r)),{reviewId:r.reviewId,state:'claimed_local_review',revoked:false,rollback:false,localOnly:true});
});
test('raw or foreign preparer tokens, duplicate or concurrent review creation rejected',async()=>{
 const x=setup(),y=setup();await assert.rejects(()=>x.h.beginReview(x.binding,{}),denied);
 const foreign=await y.h.prepare(y.binding);await assert.rejects(()=>x.h.beginReview(x.binding,foreign),denied);
 const token=await x.h.prepare(x.binding),race=await Promise.allSettled([x.h.beginReview(x.binding,token),x.h.beginReview(x.binding,token)]);assert.equal(race.filter(v=>v.status==='fulfilled').length,1);assert.equal(race.filter(v=>v.status==='rejected').length,1);
 await assert.rejects(()=>x.h.beginReview(x.binding,token),denied);
});
test('literal decision and exact one-time challenge required; explicit rejection is terminal',async()=>{
 const x=setup(),r=await x.start();
 for(const bad of [{...decision(r),approved:true},{...decision(r),decision:true},{...decision(r),decision:'yes'},{...decision(r),reviewDigest:'0'.repeat(64)},{...decision(r),challenge:'0'.repeat(64)}])await assert.rejects(()=>x.h.decide(x.binding,bad),denied);
 const getter={...decision(r)};Object.defineProperty(getter,'challenge',{get(){throw Error('getter called')},enumerable:true});await assert.rejects(()=>x.h.decide(x.binding,getter),denied);
 const d=await x.h.decide(x.binding,decision(r,'reject_render'));assert.equal(d.state,'rejected_local_review');
 await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);await assert.rejects(()=>x.h.claim(x.binding,claimMsg(r,d)),denied);
});
test('foreign session and owner/member changes deny decision, claim and revoke',async()=>{
 const x=setup(),r=await x.start();
 await assert.rejects(()=>x.h.decide({...x.binding,sessionId:id(99)},decision(r)),denied);
 x.owner.userId=id(99);await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 x.owner.userId=x.binding.userId;x.owner.activeOwner=false;await assert.rejects(()=>x.h.revoke(x.binding,revokeMsg(r)),denied);
 x.owner.activeOwner=true;const d=await x.h.decide(x.binding,decision(r));x.owner.sessionId=id(99);await assert.rejects(()=>x.h.claim(x.binding,claimMsg(r,d)),denied);await assert.rejects(()=>x.h.revoke(x.binding,revokeMsg(r)),denied);
});
test('source/input/result/intent/grant readback changes deny review decision and later claim',async()=>{
 for(const patch of [{grantEnabled:false},{grantCheckedAt:t-86400000},{intentState:'approved'},{approvalExpiresAt:t},{protocolVersion:1},{binding:{resultRef:id(99)}}]){
  const x=setup(),r=await x.start();if(patch.binding)x.row.binding={...x.binding,...patch.binding};else Object.assign(x.row,patch);
  await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 }
 const x=setup(),r=await x.start();x.row.inputBytes=Buffer.from(JSON.stringify(pilotInput));await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 const y=setup(),s=await y.start(),d=await y.h.decide(y.binding,decision(s));y.outcome.payload.offer_text='Manipuliert';y.row.outcomeBytes=Buffer.from(JSON.stringify(y.outcome));await assert.rejects(()=>y.h.claim(y.binding,claimMsg(s,d)),denied);
});
test('expired source prevents claim but revocation is independent of it while owner/session remains live',async()=>{
 const x=setup(),r=await x.start(),d=await x.h.decide(x.binding,decision(r));
 x.setAt(t+100);x.row.grantEnabled=false;x.row.intentState='revoked';const before=x.reads;
 await assert.rejects(()=>x.h.claim(x.binding,claimMsg(r,d)),denied);const n=x.reads;assert(n>before);
 assert.equal((await x.h.revoke(x.binding,revokeMsg(r))).revoked,true);assert.equal(x.reads,n);
 await assert.rejects(()=>x.h.claim(x.binding,claimMsg(r,d)),denied);
 const y=setup(),s=await y.start();y.setAt(t+1000);await assert.rejects(()=>y.h.revoke(y.binding,revokeMsg(s)),denied);
});
test('monotonic clock and expiry checks fail closed',async()=>{
 const x=setup(),r=await x.start();x.setAt(t-1);await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 x.setAt(t+100);await assert.rejects(()=>x.h.decide(x.binding,decision(r)),denied);
 assert.equal((await x.h.revoke(x.binding,revokeMsg(r))).revoked,true);
 const y=setup();y.row.grantCheckedAt=t-86400000+10;const s=await y.start();assert.equal(s.descriptor.renderApprovalExpiresAt,t+10);y.setAt(t+10);await assert.rejects(()=>y.h.decide(y.binding,decision(s)),denied);assert.equal((await y.h.revoke(y.binding,revokeMsg(s))).revoked,true);
});
test('concurrent valid decision and claim each have exactly one local winner',async()=>{
 const x=setup(),r=await x.start(),ds=await Promise.allSettled([x.h.decide(x.binding,decision(r)),x.h.decide(x.binding,decision(r))]);const win=ds.find(v=>v.status==='fulfilled');
 assert.equal(ds.filter(v=>v.status==='fulfilled').length,1);assert.equal(ds.filter(v=>v.status==='rejected').length,1);
 const cs=await Promise.allSettled([x.h.claim(x.binding,claimMsg(r,win.value)),x.h.claim(x.binding,claimMsg(r,win.value))]);assert.equal(cs.filter(v=>v.status==='fulfilled').length,1);assert.equal(cs.filter(v=>v.status==='rejected').length,1);
});
test('revocation beats decision or claim paused inside independent source read, cannot be rolled back',async()=>{
 const x=setup(),r=await x.start(),pause=x.pauseNext();const pending=x.h.decide(x.binding,decision(r));await pause.entered;
 assert.equal((await x.h.revoke(x.binding,revokeMsg(r))).revoked,true);pause.resume();await assert.rejects(()=>pending,denied);
 const y=setup(),s=await y.start(),d=await y.h.decide(y.binding,decision(s)),gate=y.pauseNext(),claiming=y.h.claim(y.binding,claimMsg(s,d));await gate.entered;assert.equal((await y.h.revoke(y.binding,revokeMsg(s))).revoked,true);gate.resume();await assert.rejects(()=>claiming,denied);
});
