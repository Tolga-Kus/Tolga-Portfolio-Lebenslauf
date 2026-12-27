// Review-only in-memory PGlite probe. No external/hosted DB connection.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const db=new PGlite();let checks=0;
const exec=s=>db.exec(s),q=(s,p=[])=>db.query(s,p),file=n=>readFile(new URL('./'+n,import.meta.url),'utf8');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const check=(actual,expected)=>{assert.deepEqual(actual,expected);checks++};
const denied=async(fn)=>{await assert.rejects(fn,e=>e.code==='42501');checks++};
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
 await exec(`create role anon nologin;create role authenticated nologin;create role customer_worker_runtime nologin;create role customer_jarvis_runtime nologin;create role service_role nologin bypassrls;create schema auth;create schema customer_private;create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;create function customer_private.current_session_active() returns boolean language sql stable as $$ select false $$;`);
 await exec(await file('account-schema-proposal.sql'));
 await exec(await file('agent-queue-schema-proposal.sql'));
 await exec('alter table public.customer_agent_orders add constraint agent_order_identity unique(tenant_id,id)');
 await exec(await file('jarvis-native-receipts-schema-proposal.sql'));
 await exec(await file('jarvis-native-runtime-schema-proposal.sql'));
 await exec("alter table customer_private.jarvis_native_approvals add column protocol_version smallint not null default 1 check(protocol_version in (1,2))");
 const fixture=await file('ci-v2-boolean-identity.sql'),sql=await readFile(new URL('./ci-v2-private-artifact-review.sql',import.meta.url),'utf8');
 // PGlite fresh private in-memory DB is template1, not the real customer_ci.
 // First prove both official guards reject, then remove only that guard in this
 // isolated PGlite test. Native PG role/lock acceptance remains separate.
 for(const s of [fixture,sql]){await assert.rejects(exec(s),/Disposable customer_ci required/);checks++}
 const withoutGuard=s=>s.replace(/do \$\$ begin[\s\S]*?end \$\$;/,'');
 await exec(withoutGuard(fixture));await exec(withoutGuard(sql));
 const role=async(name,fn)=>{await exec('set session authorization '+name);try{return await fn()}finally{await exec('set session authorization postgres')}};
 const html='<!doctype html><title>Synthetic</title>',commit='b'.repeat(40);
 async function seed(n,{collision=null}={}){
  const [user,session,tenant,order,approval,render,artifact,version,result,mission]=Array.from({length:10},(_,i)=>uuid(n+i));
  await q('insert into auth.users(id) values($1)',[user]);await q('insert into auth.sessions(id,user_id) values($1,$2)',[session,user]);
  await q("insert into public.customer_tenants values($1,'Synthetic')",[tenant]);await q("insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,'owner')",[user,tenant]);
  await q("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','Synthetic')",[order,tenant,user]);
  await q("insert into customer_private.jarvis_native_capability_grants values($1,'landing_page.draft.generate','auhccyenplvtcxxjicjg',$2,$3,clock_timestamp()-interval '1 minute',clock_timestamp()+interval '10 minutes',true)",[tenant,commit,'sha256:'+'1'.repeat(64)]);
  const {rows:[a]}=await q("insert into customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,input,expires_at,protocol_version) values($1,$2,$3,$4,$5,'landing_page.draft.generate','Synthetic','{\"topic\":\"Synthetic\"}',clock_timestamp()+interval '5 minutes',2) returning floor(extract(epoch from expires_at)*1000)::bigint::text ms,encode(sha256(convert_to(input::text,'UTF8')),'hex') hash",[approval,tenant,order,user,session]);
  await q("insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome) values($1,$1,$2,$3,'draft_ready',$4::jsonb)",[approval,tenant,order,JSON.stringify({requestId:approval,approvalId:approval,tenantId:tenant,orderId:order,status:'draft_ready',resultRef:result,productionReady:false,reviewRequired:true,payload:{draft_status:'DRAFT_ONLY'}})]);
  const {rows:[x]}=await q("select floor(extract(epoch from clock_timestamp()+interval '4 minutes')*1000)::bigint::text ms");
  const expected={schemaVersion:1,tenantId:tenant,userId:user,sessionId:session,orderId:order,approvalId:approval,requestId:approval,renderApprovalId:render,missionId:mission,stepIndex:0,capabilityId:'landing_page.draft.generate',resultRef:result,coreCommit:commit,approvedInputHash:a.hash,designId:'undertone',registryVersion:1,designSourceCommit:commit,registryReviewCommit:commit,registryManifestSha256:'a'.repeat(64),renderReceiptHash:'a'.repeat(64),artifactId:collision??artifact,versionId:version,version:1,contentHash:hash(html),byteLength:Buffer.byteLength(html),mimeType:'text/html; charset=utf-8',approvalExpiresAt:Number(a.ms),renderApprovalExpiresAt:Number(x.ms)};
  await q('insert into customer_private.ci_render_approval values($1,$2,$3,$4,$5,$6,$7::jsonb,to_timestamp($8::double precision/1000))',[render,tenant,order,user,session,approval,JSON.stringify(expected),x.ms]);
  return {args:[render,tenant,order,user,session],expected,artifact:expected.artifactId,version,user,session,tenant,order,render};
 }
 const a=await seed(10),b=await seed(30),c=await seed(50,{collision:a.artifact}),d=await seed(70);
 // Reproduces old stable timestamp's stale session under a single delayed
 // statement. Actual separate-backend wait is a separate native test.
 await q("update auth.sessions set not_after=clock_timestamp()+interval '100 milliseconds' where id=$1",[a.session]);
 await q("create function pg_temp.ci_clock_probe(u uuid,s uuid) returns boolean[] language plpgsql volatile as $$ begin perform pg_sleep(0.20); return array[customer_private.jarvis_v2_identity_current(u,s),customer_private.ci_artifact_identity_now(u,s)]; end $$");
 check((await q('select pg_temp.ci_clock_probe($1,$2) x',[a.user,a.session])).rows[0].x,[true,false]);
 await q('update auth.sessions set not_after=null where id=$1',[a.session]);
 for(const patch of [{extra:'no'},{version:2},{mimeType:'text/plain'},{tenantId:b.tenant},{capabilityId:'gmail.send'}]){
  await assert.rejects(q('update customer_private.ci_render_approval set expected=expected||$2::jsonb where id=$1',[a.render,JSON.stringify(patch)]),e=>e.code==='23514');checks++;
 }
 const resolve=async p=>(await q('select customer_private.ci_artifact_resolve($1,$2,$3,$4,$5) x',p.args)).rows[0].x;
 const commitArtifact=async(p,e=p.expected,h=html)=>(await q("select customer_private.ci_artifact_commit($1,$2,$3,$4,$5,$6::jsonb,decode($7,'hex')) x",[...p.args,JSON.stringify(e),Buffer.from(h).toString('hex')])).rows[0].x;
 const read=async p=>(await q('select descriptor,encode(html,\'hex\') hex from customer_private.ci_artifact_read($1,$2,$3,$4,$5,$6,$7)',[...p.args,p.artifact,p.version])).rows;
 await role('ci_artifact_runtime',async()=>{
  await q("select set_config('ci_artifact.tenant',$1,false),set_config('ci_artifact.user',$2,false)",[b.tenant,b.user]);
  check(await resolve(a),a.expected);
  for(let i=0;i<5;i++){const args=[...a.args];args[i]=b.args[i];check(await resolve({...a,args}),null);check(await commitArtifact({...a,args}),null);check(await read({...a,args}),[])}
  check(await commitArtifact(a,{...a.expected,mimeType:'text/plain'}),null);check(await commitArtifact(a,a.expected,'different'),null);
  check(await read(a),[]);check(await commitArtifact(a),a.expected);check(await commitArtifact(a),a.expected);
  check(await read(a),[{descriptor:a.expected,hex:Buffer.from(html).toString('hex')}]);
  check(await read({...a,version:b.version}),[]);
  check(await commitArtifact(c),null);check(await read(c),[]);
  check(await commitArtifact(b),b.expected);
  for(const sql of ['select * from customer_private.ci_html_artifact','select * from customer_private.ci_render_approval','select * from customer_private.jarvis_native_approvals','select * from auth.sessions','select customer_private.ci_artifact_identity_now(null,null)','set role ci_artifact_definer','delete from customer_private.ci_html_artifact'])await denied(()=>q(sql));
 });
 await role('ci_artifact_runtime',async()=>{await exec('begin isolation level repeatable read');check(await resolve(d),null);check(await commitArtifact(d),null);await exec('rollback')});
 await role('ci_artifact_runtime',async()=>{await exec('begin');check(await commitArtifact(d),d.expected);await exec('rollback')});
 await role('ci_artifact_runtime',async()=>{check(await read(d),[]);check(await commitArtifact(d),d.expected)});
 check((await q('select current_user,session_user')).rows,[{current_user:'postgres',session_user:'postgres'}]);await exec('begin');await q('select pg_advisory_xact_lock(hashtextextended($1,0))',[a.render]);await q('insert into customer_private.ci_render_revoke values($1)',[a.render]);await exec('commit');
 await role('ci_artifact_runtime',async()=>{check(await resolve(a),null);check(await read(a),[]);check(await commitArtifact(a),null);check(await resolve(b),b.expected)});
 await q("update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[b.session]);
 await role('ci_artifact_runtime',async()=>{check(await resolve(b),null);check(await read(b),[]);check(await commitArtifact(b),null)});
 for(const name of ['anon','authenticated','service_role','customer_worker_runtime','customer_jarvis_runtime'])await role(name,async()=>{await denied(()=>q('select * from customer_private.ci_html_artifact'));await denied(()=>resolve(d))});
 console.log('PGlite synthetic single-backend PASS',checks,'checks; not native PG, hosted authority, storage service, or concurrency proof');
}finally{await db.close()}
