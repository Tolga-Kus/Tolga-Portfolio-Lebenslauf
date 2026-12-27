// Disposable real PostgreSQL-compatible proof, not a native race/hosted proof.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {seedDurableReview,digest,stageOp,decideOp,claimOp,revokeOp,readOp} from './ci-v2-durable-render-review-fixture.mjs';
const db=new PGlite();let checks=0;
const exec=s=>db.exec(s),q=(s,p=[])=>db.query(s,p),file=n=>readFile(new URL('./'+n,import.meta.url),'utf8');
const check=(a,b)=>{assert.deepEqual(a,b);checks++};
const deny=async fn=>{await assert.rejects(fn,e=>e.code==='42501');checks++};
const stageRole='ci_dreview_stager',reviewRole='ci_dreview_reviewer';
const role=async(name,fn)=>{await exec('set session authorization '+name);try{return await fn()}finally{await exec('set session authorization postgres')}};
const stage=(p,...args)=>role(stageRole,()=>stageOp(q,p,...args)),decide=(p,d,...args)=>role(reviewRole,()=>decideOp(q,p,d,...args)),claim=(p,d,...args)=>role(stageRole,()=>claimOp(q,p,d,...args)),revoke=p=>role(reviewRole,()=>revokeOp(q,p)),read=p=>role(stageRole,()=>readOp(q,p));
const commit='b'.repeat(40);
try{
 await exec("create role anon nologin;create role authenticated nologin;create role customer_worker_runtime nologin;create role customer_jarvis_runtime nologin;create role service_role nologin bypassrls;create schema auth;create schema customer_private;create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;create function customer_private.current_session_active() returns boolean language sql stable as $$ select false $$;");
 await exec(await file('account-schema-proposal.sql'));await exec(await file('agent-queue-schema-proposal.sql'));await exec('alter table public.customer_agent_orders add constraint agent_order_identity unique(tenant_id,id)');await exec(await file('jarvis-native-receipts-schema-proposal.sql'));await exec(await file('jarvis-native-runtime-schema-proposal.sql'));await exec("alter table customer_private.jarvis_native_approvals add column protocol_version smallint not null default 1 check(protocol_version in (1,2))");
 const withoutGuard=s=>s.replace(/do \$\$ begin[\s\S]*?end \$\$;/,'');
 for(const name of ['ci-v2-boolean-identity.sql','ci-v2-private-artifact-review.sql','ci-v2-durable-render-review.sql']){
  const text=await file(name);await assert.rejects(exec(text),/Disposable customer_ci required/);checks++;await exec(withoutGuard(text));
 }
 const a=await seedDurableReview(q,commit),b=await seedDurableReview(q,commit),c=await seedDurableReview(q,commit,{collisionArtifact:a.descriptor.artifactId});
 const stageExpected=p=>({reviewId:p.review,reviewDigest:p.reviewDigest,state:'pending_review_fixture'});
 const receiptExpected=(p,d)=>({reviewId:p.review,reviewDigest:p.reviewDigest,decisionDigest:d.decisionDigest,descriptor:p.descriptor,state:'claimed_review_fixture'});
 const approved=(p,d)=>({reviewId:p.review,reviewDigest:p.reviewDigest,decisionDigest:d.decisionDigest,state:'approved_review_fixture'});
 const sameBytes=a.envelopeBytes.toString('utf8');
 for(const raw of [' '+sameBytes,sameBytes.replace('{"schemaVersion":1,','{"schemaVersion":1.0,'),sameBytes.replace('{"schemaVersion":1,','{"schemaVersion":1,"schemaVersion":1,'),sameBytes.replace('{"schemaVersion":1,','{"schemaVersion":1,"extra":0,'),sameBytes.replace('"byteLength":'+a.descriptor.byteLength,'"byteLength":'+a.descriptor.byteLength+'.0')]){
  assert.notEqual(raw,sameBytes);const bytes=Buffer.from(raw);check(await stage(a,bytes,digest(bytes)),null);
 }
 check(await stage(a,a.envelopeBytes,'0'.repeat(64)),null);
 check(await stage({...a,scope:[b.tenant,...a.scope.slice(1)]}),null);
 const badEnv=JSON.parse(sameBytes);badEnv.descriptor.contentHash='0'.repeat(64);const badBytes=Buffer.from(JSON.stringify(badEnv));check(await stage(a,badBytes,digest(badBytes)),null);
 check(await stage(a),stageExpected(a));check(await stage(a),null);check(await read(a),null);
 const d=await a.decision(),badDecision=Buffer.from(d.decisionBytes.toString('utf8').replace('"schemaVersion":1','"schemaVersion":1,"schemaVersion":1'));
 check(await decide(a,{decisionBytes:badDecision,decisionDigest:digest(badDecision)}),null);check(await decide(a,d,'0'.repeat(64)),null);
 check(await claim(a,d),null);
 await role(stageRole,async()=>{await deny(()=>decideOp(q,a,d));await deny(()=>revokeOp(q,a));await deny(()=>q('select * from customer_private.ci_dreview_pending'));await deny(()=>q('select * from customer_private.ci_render_approval'));await deny(()=>q('select customer_private.ci_artifact_resolve(null,null,null,null,null)'));await deny(()=>q("select customer_private.ci_dreview_descriptor('{}'::jsonb)"));await deny(()=>q('set role ci_dreview_definer'));await deny(()=>q('select * from auth.sessions'))});
 await role(reviewRole,async()=>{await deny(()=>stageOp(q,a));await deny(()=>claimOp(q,a,d));await deny(()=>readOp(q,a));await deny(()=>q('select * from customer_private.ci_dreview_decision'));await deny(()=>q('select * from customer_private.jarvis_native_approvals'));await deny(()=>q('select customer_private.ci_artifact_identity_now(null,null)'));await deny(()=>q('select customer_private.ci_artifact_resolve(null,null,null,null,null)'));await deny(()=>q('set role ci_dreview_definer'))});
 for(const name of ['anon','authenticated','service_role','customer_worker_runtime','customer_jarvis_runtime','ci_artifact_runtime'])await role(name,async()=>{await deny(()=>q('select * from customer_private.ci_dreview_artifact'));await deny(()=>stageOp(q,a));await deny(()=>decideOp(q,a,d));await deny(()=>readOp(q,a))});
 for(let i=0;i<5;i++){const args=[...a.args];args[i]=b.args[i];check(await decide({...a,args},d),null);check(await claim({...a,args},d),null);check(await read({...a,args}),null);check(await revoke({...a,args}),false)}
 // Viewer context cannot widen scope via custom GUC.
 await role(stageRole,async()=>{await q("select set_config('ci_dreview.tenant',$1,false),set_config('ci_dreview.user',$2,false)",[b.tenant,b.user]);check(await readOp(q,a),null)});
 check(await decide(a,d),approved(a,d));check(await decide(a,d),null);
 const changed=Buffer.from(a.html);changed[0]^=1;check(await claim(a,d,changed),null);check(await claim(a,{...d,decisionDigest:'0'.repeat(64)}),null);
 check(await claim(a,d),receiptExpected(a,d));check(await claim(a,d),null);check(await read(a),receiptExpected(a,d));check(await revoke(a),false);
 const {rows:[stored]}=await q("select encode(sha256(html),'hex') h,octet_length(html) n,descriptor from customer_private.ci_dreview_artifact where review_id=$1",[a.review]);check(stored,{h:digest(a.html),n:a.html.length,descriptor:a.descriptor});
 check((await q("select (select count(*)::int from customer_private.ci_render_approval) n,(select count(*)::int from customer_private.ci_html_artifact) a")).rows[0],{n:0,a:0});
 // Observe rollback of staging, decision, and claim independently.
 await role(stageRole,async()=>{await exec('begin');check(await stageOp(q,b),stageExpected(b));await exec('rollback')});check(await stage(b),stageExpected(b));
 const bd=await b.decision();
 await role(reviewRole,async()=>{await exec('begin');check(await decideOp(q,b,bd),approved(b,bd));await exec('rollback')});check(await decide(b,bd),approved(b,bd));
 await role(stageRole,async()=>{await exec('begin');check(await claimOp(q,b,bd),receiptExpected(b,bd));await exec('rollback')});check(await read(b),null);check(await claim(b,bd),receiptExpected(b,bd));
 check(await stage(c),stageExpected(c));const cd=await c.decision();check(await decide(c,cd),approved(c,cd));check(await claim(c,cd),null);
 const malformed=await seedDurableReview(q,commit,{invalidHtml:Buffer.from([0xc3,0x28])});check(await stage(malformed),stageExpected(malformed));const md=await malformed.decision();check(await decide(malformed,md),approved(malformed,md));check(await claim(malformed,md),null);check(await read(malformed),null);
 const e=await seedDurableReview(q,commit);check(await stage(e),stageExpected(e));const ed=await e.decision('reject_render');check((await decide(e,ed)).state,'rejected_review_fixture');check(await claim(e,ed),null);check(await revoke(e),false);
 const f=await seedDurableReview(q,commit);check(await stage(f),stageExpected(f));const fd=await f.decision();check(await decide(f,fd),approved(f,fd));
 // Expired source grant blocks claim while same live owner can still revoke.
 await q("update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1",[f.tenant]);check(await claim(f,fd),null);check(await revoke(f),true);check(await revoke(f),false);check(await claim(f,fd),null);
 const g=await seedDurableReview(q,commit);check(await stage(g),stageExpected(g));const gd=await g.decision();check(await revoke(g),true);check(await decide(g,gd),null);check(await claim(g,gd),null);
 const j=await seedDurableReview(q,commit);check(await stage(j),stageExpected(j));const jd=await j.decision();
 await q("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[j.session]);check(await decide(j,jd),null);check(await revoke(j),false);
 await role(stageRole,async()=>{await exec('begin isolation level repeatable read');check(await readOp(q,a),null);check(await claimOp(q,a,d),null);await exec('rollback')});
 console.log('Durable render review local PGlite PASS: '+checks+' assertions, split runtime roles, exact handshake bytes, scoped immutable approval/claim/revoke and rollback; NOT native concurrency or hosted authority.');
}finally{await db.close()}
