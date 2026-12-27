// Disposable, independent real PostgreSQL-compatible scope/byte probe.
// No external/hosted DB connection, production role, approval or artifact row.
import {PGlite} from '@electric-sql/pglite';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {makeLocalRenderApprovalHandshake} from './jarvis-v2-render-approval-handshake.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000;
const db=new PGlite();let at=t,checks=0,sourceReads=0,ownerReads=0;
const check=(a,b)=>{assert.deepEqual(a,b);checks++};
const denied=async fn=>{await assert.rejects(fn,/RENDER_REVIEW_UNCONFIRMED|TRUSTED_RENDER_UNCONFIRMED|PRIVATE_ARTIFACT_UNCONFIRMED/);checks++};
const q=(sql,args=[])=>db.query(sql,args);
const base=n=>({tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(n),approvalId:id(n+1),requestId:id(n+1),missionId:id(n+2),resultRef:id(n+3),intentId:id(n+4),stepIndex:1,coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)});
const put=async b=>{
 const outcome={status:'draft_ready',tenantId:b.tenantId,orderId:b.orderId,approvalId:b.approvalId,requestId:b.requestId,resultRef:b.resultRef,productionReady:false,reviewRequired:true,payload:pilotPayload()};
 await q('insert into source_fixture values($1,$2::jsonb,$3::jsonb,$4::jsonb,true,$5,$6,$7,$8,$9)',[b.approvalId,JSON.stringify(b),JSON.stringify(pilotInput),JSON.stringify(outcome),t-1,t+100,t+1000,t+1000,'pending_review']);
 const {rows:[r]}=await q("select encode(sha256(convert_to(input::text,'UTF8')),'hex') as h from source_fixture where id=$1",[b.approvalId]);
 return {...b,approvedInputHash:r.h};
};
try{
 await db.exec("create temporary table owner_fixture(tenant uuid not null,uid uuid not null,session_id uuid not null,role text not null,active boolean not null,expires_ms bigint not null,primary key(tenant,uid,session_id));create temporary table source_fixture(id uuid primary key,binding jsonb not null,input jsonb not null,outcome jsonb not null,grant_enabled boolean not null,grant_checked bigint not null,approval_expires bigint not null,grant_expires bigint not null,intent_expires bigint not null,intent_state text not null)");
 await q("insert into owner_fixture values($1,$2,$3,'owner',true,$4),($5,$6,$7,'owner',true,$4)",[id(1),id(2),id(3),t+1000,id(99),id(98),id(97)]);
 const readCurrentOwnerSession=async b=>{
  ownerReads++;
  const {rows}=await q("select tenant::text as tenant,uid::text as uid,session_id::text as sid,(active and role='owner' and expires_ms>$4) as owner,expires_ms from owner_fixture where tenant=$1 and uid=$2 and session_id=$3",[b.tenantId,b.userId,b.sessionId,at]);
  if(rows.length!==1)return null;const r=rows[0];return {tenantId:r.tenant,userId:r.uid,sessionId:r.sid,activeOwner:r.owner,sessionExpiresAt:Number(r.expires_ms)};
 };
 const readVerifiedSource=async wanted=>{
  sourceReads++;
  const {approvedInputHash,...scope}=wanted;void approvedInputHash;
  // Independently read the synthetic current owner and exact binding in same
  // query; this is not a real service query or authority.
  const {rows}=await q("select s.binding,convert_to(s.input::text,'UTF8') as input_bytes,convert_to(s.outcome::text,'UTF8') as outcome_bytes,encode(sha256(convert_to(s.input::text,'UTF8')),'hex') as h,s.grant_enabled,s.grant_checked,s.approval_expires,s.grant_expires,s.intent_expires,s.intent_state,(o.active and o.role='owner' and o.expires_ms>$5) as owner,o.expires_ms from source_fixture s join owner_fixture o on o.tenant=$2 and o.uid=$3 and o.session_id=$4 where s.id=$1 and s.binding=$6::jsonb",[scope.approvalId,scope.tenantId,scope.userId,scope.sessionId,at,JSON.stringify(scope)]);
  if(rows.length!==1)return null;const r=rows[0];return {binding:{...r.binding,approvedInputHash:r.h},activeOwner:r.owner,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:r.grant_enabled,grantCheckedAt:Number(r.grant_checked),sessionExpiresAt:Number(r.expires_ms),approvalExpiresAt:Number(r.approval_expires),grantExpiresAt:Number(r.grant_expires),intentExpiresAt:Number(r.intent_expires),intentState:r.intent_state,inputBytes:Buffer.from(r.input_bytes),outcomeBytes:Buffer.from(r.outcome_bytes)};
 };
 const h=makeLocalRenderApprovalHandshake({readCurrentOwnerSession,readVerifiedSource,now:()=>at});
 const bind=await put(base(10)),row=await readVerifiedSource(bind);
 check(hash(row.inputBytes),bind.approvedInputHash);check(hash(Buffer.from(JSON.stringify(pilotInput)))===bind.approvedInputHash,false);
 const token=await h.prepare(bind),r=await h.beginReview(bind,token);
 const {rows:[envProof]}=await q("select encode(sha256($1::bytea),'hex') as h,octet_length($1::bytea) as n",[r.envelopeBytes]);check(envProof.h,r.reviewDigest);check(envProof.n,r.envelopeBytes.length);
 check(r.descriptor.approvedInputHash,bind.approvedInputHash);check(JSON.parse(r.envelopeBytes.toString('utf8')).sourceOutcomeHash,hash(row.outcomeBytes));check(hash(r.previewBytes),r.descriptor.contentHash);
 const msg={reviewId:r.reviewId,reviewDigest:r.reviewDigest,decision:'approve_render',challenge:r.challenge};
 await denied(()=>h.decide({...bind,sessionId:id(97)},msg));
 await q("update owner_fixture set role='member' where tenant=$1 and uid=$2 and session_id=$3",[bind.tenantId,bind.userId,bind.sessionId]);await denied(()=>h.decide(bind,msg));
 await q("update owner_fixture set role='owner' where tenant=$1 and uid=$2 and session_id=$3",[bind.tenantId,bind.userId,bind.sessionId]);const d=await h.decide(bind,msg);
 const {rows:[decisionProof]}=await q("select encode(sha256($1::bytea),'hex') as h",[d.decisionBytes]);check(decisionProof.h,d.decisionDigest);
 await denied(()=>h.decide(bind,msg));
 const claimMsg={reviewId:r.reviewId,reviewDigest:r.reviewDigest,decisionDigest:d.decisionDigest};
 await q("update source_fixture set outcome=jsonb_set(outcome,'{payload,problem}',to_jsonb('changed'::text)) where id=$1",[bind.approvalId]);await denied(()=>h.claim(bind,claimMsg));
 // Restore the exact persisted PostgreSQL JSONB source, then local claim one winner.
 await q('update source_fixture set outcome=$2::jsonb where id=$1',[bind.approvalId,row.outcomeBytes.toString('utf8')]);
 const c=await h.claim(bind,claimMsg);check(hash(c.bytes),r.descriptor.contentHash);check(c.renderApprovalIssued,false);check(c.storage,'none');await denied(()=>h.claim(bind,claimMsg));
 const b=await put(base(30)),s=await h.beginReview(b,await h.prepare(b)),dm={reviewId:s.reviewId,reviewDigest:s.reviewDigest,decision:'approve_render',challenge:s.challenge},done=await h.decide(b,dm);
 await q("update source_fixture set grant_enabled=false,intent_state='revoked' where id=$1",[b.approvalId]);at=t+101;
 await denied(()=>h.claim(b,{reviewId:s.reviewId,reviewDigest:s.reviewDigest,decisionDigest:done.decisionDigest}));const n=sourceReads,o=ownerReads;
 check((await h.revoke(b,{reviewId:s.reviewId,reviewDigest:s.reviewDigest})).revoked,true);check(sourceReads,n);check(ownerReads,o+1);
 // No durable approval/receipt/artifact rows or schema objects were created.
 const {rows:[counts]}=await q("select (select count(*)::int from source_fixture) as sources,(select count(*)::int from owner_fixture) as owners");
 check(counts,{sources:2,owners:2});
 console.log('Render review local PGlite PASS: '+checks+' assertions; independent scoped owner/session and persisted JSONB bytes, exact envelope/decision hashes, no hosted authority/storage.');
}finally{await db.close()}
