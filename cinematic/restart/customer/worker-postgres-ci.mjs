// V89: integration against disposable GitHub Actions PostgreSQL only.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {registerLocalExecution,makeWorkerRepository} from './worker-storage.mjs';
import {runLocalExecution,transition} from './worker-control.mjs';
import {makeWorkerService} from './worker-service.mjs';
if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||!process.env.PG_TEST_MODULE)throw Error('Disposable CI database required.');
const pg=await import(pathToFileURL(process.env.PG_TEST_MODULE).href);
const pool=new pg.default.Pool({host:'localhost',port:5432,database:'customer_ci',user:'postgres',password:process.env.PGPASSWORD,ssl:false,max:4,connectionTimeoutMillis:5000,statement_timeout:5000});
const query=(sql,params=[])=>pool.query(sql,params);
// Every repository/service statement runs with the proposed restricted role,
// not the administrative fixture role. Separate transactions retain actual CAS races.
const workerQuery=async(sql,params=[])=>{
 const client=await pool.connect();
 try{await client.query('begin');await client.query('set local role customer_worker_runtime');const r=await client.query(sql,params);await client.query('commit');return r}
 catch(e){await client.query('rollback');throw e}
 finally{client.release()}
};
const tenantA=randomUUID(),tenantB=randomUUID(),userA=randomUUID(),userB=randomUUID(),sidA=randomUUID(),sidB=randomUUID(),orderA=randomUUID(),orderB=randomUUID(),orderRevoked=randomUUID();
const fixtureAuth=user=>async()=>({userId:user,sessionId:user===userA?sidA:sidB,expiresAt:Date.now()+600000});
const request=(tenantId,orderId)=>({tenantId,orderId,approved:true,mode:'local_plan'});
const register=(tenant,order,user)=>registerLocalExecution({query:workerQuery,authenticate:fixtureAuth(user),header:'synthetic-fixture',request:request(tenant,order)});
try{
 const {rows:[db]}=await query('select current_database() as name');
 assert.equal(db.name,'customer_ci');
 assert.equal((await query("select to_regclass('customer_private.agent_executions') as t")).rows[0].t,null);
 await query("alter table auth.users add column email_confirmed_at timestamptz default now(), add column is_anonymous boolean default false, add column deleted_at timestamptz, add column banned_until timestamptz; create table auth.sessions(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,created_at timestamptz default now(),not_after timestamptz)");
 for(const file of ['pilot-session-capacity.sql','agent-queue-schema-proposal.sql','worker-storage-schema-proposal.sql','worker-role-schema-proposal.sql'])await query(await readFile(new URL('./'+file,import.meta.url),'utf8'));
 const {rows:[role]}=await workerQuery("select current_user as name,rolsuper,rolbypassrls,rolcanlogin,rolcreaterole,rolcreatedb from pg_roles where rolname=current_user");
 assert.deepEqual(role,{name:'customer_worker_runtime',rolsuper:false,rolbypassrls:false,rolcanlogin:false,rolcreaterole:false,rolcreatedb:false});
 await assert.rejects(workerQuery('select * from public.customer_workspace_items'),e=>e.code==='42501');
 await assert.rejects(workerQuery('select * from auth.sessions'),e=>e.code==='42501');
 await assert.rejects(workerQuery('update public.customer_memberships set active=false'),e=>e.code==='42501');
 await assert.rejects(workerQuery('delete from auth.sessions'),e=>e.code==='42501');
 await assert.rejects(workerQuery('delete from customer_private.agent_executions'),e=>e.code==='42501');
 await query("insert into auth.users(id) values($1),($2)",[userA,userB]);
 await query("insert into auth.sessions(id,user_id) values($1,$2),($3,$4)",[sidA,userA,sidB,userB]);
 await query("insert into public.customer_tenants(id,name) values($1,'CI A'),($2,'CI B')",[tenantA,tenantB]);
 await query("insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,'member'),($3,$4,'member')",[userA,tenantA,userB,tenantB]);
 await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','QA Wareneingang'),($4,$5,$6,1,'office','QA Verwaltung'),($7,$2,$3,2,'quality','QA Berechtigungsentzug')",[orderA,tenantA,userA,orderB,tenantB,userB,orderRevoked]);
 await assert.rejects(register(tenantB,orderB,userA));
 const a=await register(tenantA,orderA,userA),b=await register(tenantB,orderB,userB);
 await assert.rejects(register(tenantA,orderA,userA));
 const repoA=makeWorkerRepository({query:workerQuery,tenantId:tenantA}),repoB=makeWorkerRepository({query:workerQuery,tenantId:tenantB});
 assert.equal(await repoB.get(a.id),null);
 assert.equal(await repoA.get(b.id),null);
 const original=await repoA.get(a.id);
 assert.equal(original.version,0);
 const left=transition(original,{type:'claim',tenantId:tenantA,expectedVersion:0,token:randomUUID()},Date.now());
 const right=transition(original,{type:'claim',tenantId:tenantA,expectedVersion:0,token:randomUUID()},Date.now());
 const race=await Promise.all([repoA.compareAndSwap(a.id,0,left),repoA.compareAndSwap(a.id,0,right)]);
 assert.equal(race.filter(Boolean).length,1);
 const claimed=await repoA.get(a.id);
 assert.equal(claimed.status,'claimed');
 assert.equal(claimed.events.length,2);
 assert.equal(await repoA.compareAndSwap(a.id,0,left),false);
 const run=await runLocalExecution({id:b.id,tenantId:tenantB,token:randomUUID(),repository:repoB,authorize:r=>repoB.authorize(r),now:Date.now});
 assert.equal(run.status,'review_pending');
 const reloaded=await makeWorkerRepository({query:workerQuery,tenantId:tenantB}).get(b.id);
 assert.equal(reloaded.status,'review_pending');assert.equal(reloaded.version,3);assert.equal(reloaded.events.length,4);
 assert.match(reloaded.result,/Keine externe Ausführung, kein Modellaufruf/);
 assert.equal((await runLocalExecution({id:b.id,tenantId:tenantB,token:randomUUID(),repository:repoB,authorize:r=>repoB.authorize(r),now:Date.now})).status,'not_claimed');
 const revoked=await register(tenantA,orderRevoked,userA);let checks=0;
 const r=await runLocalExecution({id:revoked.id,tenantId:tenantA,token:randomUUID(),repository:repoA,now:Date.now,authorize:async row=>{
  if(++checks===3)await query('update public.customer_memberships set active=false where tenant_id=$1 and user_id=$2',[tenantA,userA]);
  return repoA.authorize(row);
 }});
 assert.equal(r.status,'failed');
 assert.equal((await repoA.get(revoked.id)).result,null);
 assert.equal(await repoA.authorize(await repoA.get(revoked.id)),false);
 await assert.rejects(register(tenantA,orderRevoked,userA));
 const orderService=randomUUID();
 await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,2,'office','QA Service')",[orderService,tenantB,userB]);
 const env={CUSTOMER_WORKER_LOCAL_ENABLED:'true',CUSTOMER_WORKER_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true'};
 const disabled=makeWorkerService({env:{},query:workerQuery,authenticate:fixtureAuth(userB)});
 assert.equal(disabled.available,false);assert.equal((await disabled.start('fixture',request(tenantB,orderService))).status,503);
 const service=makeWorkerService({env,query:workerQuery,authenticate:fixtureAuth(userB)});
 const target={tenantId:tenantB,orderId:orderService};
 assert.equal((await service.read('fixture',target)).body.execution,null);
 assert.equal((await service.start('fixture',{...request(tenantB,orderService),approved:false})).status,400);
 const started=await service.start('fixture',request(tenantB,orderService));
 assert.equal(started.status,200);assert.equal(started.body.execution.status,'review_pending');
 assert.match(started.body.execution.result,/QA Service/);
 assert.deepEqual(Object.keys(started.body.execution).sort(),['id','receipt','result','status']);
 const proof=started.body.execution.receipt;
 assert.equal(proof.version,3);assert.equal(proof.mode,'local_plan');assert.equal(proof.externalExecution,false);assert.equal(proof.modelInvocation,false);assert.equal(proof.recoveryRequired,false);
 assert.deepEqual(proof.events.map(e=>e.event),['queued','claimed','started','result_ready']);
 assert.equal(proof.resultSha256,createHash('sha256').update(started.body.execution.result,'utf8').digest('hex'));
 assert.deepEqual(Object.keys(proof).sort(),['createdAt','events','externalExecution','mode','modelInvocation','recoveryRequired','resultSha256','updatedAt','version']);
 for(const e of proof.events)assert.deepEqual(Object.keys(e).sort(),['at','event']);
 for(const secret of [userA,userB,sidA,sidB])assert.ok(!JSON.stringify(started.body.execution).includes(secret));
 const repeated=await service.start('fixture',request(tenantB,orderService));
 assert.equal(repeated.status,200);assert.deepEqual(repeated.body.execution,started.body.execution);
 const persisted=await workerQuery('select id,version,snapshot from customer_private.agent_executions where tenant_id=$1 and order_id=$2',[tenantB,orderService]);
 assert.equal(persisted.rows.length,1);assert.equal(persisted.rows[0].version,3);assert.equal(persisted.rows[0].snapshot.events.filter(e=>e.event==='started').length,1);
 const foreignService=makeWorkerService({env,query:workerQuery,authenticate:fixtureAuth(userA)});
 assert.equal((await foreignService.read('fixture',target)).body.execution,null);
 assert.equal((await foreignService.start('fixture',request(tenantB,orderService))).status,409);
 await query('delete from auth.sessions where id=$1',[sidB]);
 assert.equal((await service.read('fixture',target)).body.execution,null);
 console.log('V91 restricted worker role PASS: no admin, no BYPASSRLS, no login, no unrelated workspace reads, no session or membership mutation, no execution deletion. All worker flows used restricted role.');
 console.log('V90 service integration PASS: explicit local start, sanitized results and receipt, idempotent readback, foreign and revoked session denial.');
 console.log('V89 PostgreSQL end-to-end PASS: parameterized queries, cross-tenant denial, replay denial, concurrent claim, stale CAS, persisted report, revocation.');
}finally{await pool.end()}
