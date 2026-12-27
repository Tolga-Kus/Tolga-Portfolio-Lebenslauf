// Disposable real PostgreSQL JSONB bytes bridge probe. Does not connect to a
// hosted database, test roles/grants, deliver authority, or register a service.
import {PGlite} from '@electric-sql/pglite';
import {makeTrustedRenderPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000,hash=b=>createHash('sha256').update(b).digest('hex');
const db=new PGlite();
try{
 await db.exec('create table source_fixture(id uuid primary key,input jsonb not null,outcome jsonb not null)');
 const base={tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),missionId:id(6),resultRef:id(7),intentId:id(8),stepIndex:1,coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)};
 const outcome={status:'draft_ready',tenantId:base.tenantId,orderId:base.orderId,approvalId:base.approvalId,requestId:base.requestId,resultRef:base.resultRef,productionReady:false,reviewRequired:true,payload:pilotPayload()};
 await db.query('insert into source_fixture values($1,$2::jsonb,$3::jsonb)',[base.approvalId,JSON.stringify(pilotInput),JSON.stringify(outcome)]);
 const q=async()=>{const r=(await db.query("select convert_to(input::text,'UTF8') as i,convert_to(outcome::text,'UTF8') as o,encode(sha256(convert_to(input::text,'UTF8')),'hex') as h from source_fixture where id=$1",[base.approvalId])).rows;assert.equal(r.length,1);return r[0]};
 const p=await q(),binding={...base,approvedInputHash:p.h};
 assert.equal(hash(Buffer.from(p.i)),p.h);assert.notEqual(hash(Buffer.from(JSON.stringify(pilotInput))),p.h);
 const readVerifiedSource=async asked=>{assert.deepEqual(asked,binding);const row=await q();return {binding:{...base,approvedInputHash:row.h},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+100,approvalExpiresAt:t+100,grantExpiresAt:t+100,intentExpiresAt:t+100,intentState:'pending_review',inputBytes:Buffer.from(row.i),outcomeBytes:Buffer.from(row.o)}};
 const prep=makeTrustedRenderPreparer({readVerifiedSource,now:()=>t}),token=await prep.prepare(binding),proof=prep.inspect(token,binding);
 assert.equal(proof.approvedInputHash,p.h);assert.equal(hash(proof.bytes),proof.receipt.contentHash);
 await db.query("update source_fixture set input=jsonb_set(input,'{topic}',to_jsonb('Mismatched'::text)) where id=$1",[base.approvalId]);
 await assert.rejects(()=>prep.prepare(binding),/UNCONFIRMED/);
 console.log('Trusted renderer persisted JSONB UTF8 byte/digest bridge PASS (synthetic only)');
}finally{await db.close()}
