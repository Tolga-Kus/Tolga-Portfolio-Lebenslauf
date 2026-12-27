// Disposable native PostgreSQL independent-backend qualification only.
// Requires the earlier source-provenance schema fixture in the same CI DB.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {seedSourceBoundary,checkSourceBoundary,readSql} from './ci-v2-source-boundary-fixture.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkCustomerSourceBoundaryNative({query,Pool}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required.');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v2-source-boundary-review.sql',import.meta.url),'utf8'));
 const base={host:'localhost',port:5432,database:'customer_ci',ssl:false,max:3,connectionTimeoutMillis:5000,statement_timeout:9000};
 const admin=new Pool({...base,user:'postgres',password:process.env.PGPASSWORD});
 const cfg={writer:{role:'ci_v2_source_writer',login:'ci_v2_source_writer_login'},reader:{role:'ci_v2_source_reader',login:'ci_v2_source_reader_login'}};
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 for(const c of Object.values(cfg)){
  const password=randomBytes(32).toString('hex');
  await query("create role "+c.login+" login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant "+c.role+" to "+c.login+" with inherit false,set true");
  c.pool=new Pool({...base,user:c.login,password});
  eq((await query("select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1",[c.login])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true});
  eq((await query("select pg_get_userbyid(roleid) role,inherit_option,set_option,admin_option from pg_auth_members where member=$1::regrole",[c.login])).rows,[{role:c.role,inherit_option:false,set_option:true,admin_option:false}]);
 }
 const connect=async(kind)=>{
  const config=cfg[kind],c=await (config?.pool??admin).connect();
  try{await c.query('begin');if(config)await c.query('set local role '+config.role);
   const {rows:[r]}=await c.query('select pg_backend_pid() pid,current_user runtime,session_user login');
   eq({runtime:r.runtime,login:r.login},config?{runtime:config.role,login:config.login}:{runtime:'postgres',login:'postgres'});
   return {c,pid:r.pid,finished:false,query:(s,v=[])=>c.query(s,v)};
  }catch(e){c.release(true);throw e}
 };
 const finish=async(x,commit=false)=>{if(x&&!x.finished)try{await x.c.query(commit?'commit':'rollback')}finally{x.finished=true}};
 const close=async x=>{if(x)try{await finish(x)}finally{x.c.release()}};
 const txn=async(kind,fn)=>{const x=await connect(kind);try{const result=await fn(x.query);await finish(x,true);return result}finally{await close(x)}};
 const writer=(s,v)=>txn('writer',q=>q(s,v)),reader=(s,v)=>txn('reader',q=>q(s,v));
 const roleQuery=async(role,s,v=[])=>{
  if(role===cfg.writer.role)return writer(s,v);
  if(role===cfg.reader.role)return reader(s,v);
  return txn('admin',async q=>{await q('set local role '+role);return q(s,v)});
 };
 const blocked=async(waiter,holder)=>{assert.notEqual(waiter,holder);for(let n=0;n<150;n++){
  const {rows:[r]}=await query('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[waiter,holder]);if(r.blocked){checks++;return}await delay(20);
 }throw Error('Actual PostgreSQL blocking relationship not observed')};
 const count=async x=>(await query('select count(*)::int n from customer_private.ci_v2_source_provenance where request_id=$1',[x.approval])).rows[0].n;
 const mutations=[
  ['session',x=>["update auth.sessions set not_after=clock_timestamp()-interval '1 second' where id=$1",[x.session]]],
  ['user',x=>["update auth.users set banned_until=clock_timestamp()+interval '1 day' where id=$1",[x.user]]],
  ['membership',x=>["update public.customer_memberships set active=false where tenant_id=$1",[x.tenant]]],
  ['grant',x=>["update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1",[x.tenant]]],
 ];
 const pair=async(kind1,kind2,fn)=>{let a,b,p;try{a=await connect(kind1);b=await connect(kind2);await fn(a,b,x=>{p=x;void x.catch(()=>{})})}
  finally{try{await finish(a)}finally{try{await finish(b)}finally{if(p)await p.catch(()=>{});await close(a);await close(b)}}}};
 try{
  checks+=await checkSourceBoundary({query,exec:s=>query(s),writer,reader,roleQuery});
  // All earlier native fixture roles exist by this point in worker-postgres-ci.
  // Neither reviewed chain may use another chain's named functions or storage.
  const sourceRead='select * from customer_private.ci_v2_source_read(null::uuid,null::uuid,null::uuid,null::uuid,null::uuid,null::bigint,null::text,null::text)';
  const sourceComplete='select * from customer_private.ci_v2_source_complete(null::uuid,null::uuid,null::uuid,null::uuid,null::uuid,null::text,null::jsonb,null::bigint,null::jsonb,null::text,null::text,null::text,null::text,null::bigint,null::bigint,null::bigint)';
  const artifactRead='select customer_private.ci_artifact_read(null::uuid,null::uuid,null::uuid,null::uuid,null::uuid,null::uuid,null::uuid)';
  const durableRead='select customer_private.ci_dreview_read_receipt(null::uuid,null::uuid,null::uuid,null::uuid,null::uuid,null::text)';
  const crossDeny=async(role,sql)=>{await assert.rejects(roleQuery(role,sql),e=>e.code==='42501');checks++};
  for(const role of ['ci_artifact_runtime','ci_dreview_stager','ci_dreview_reviewer','service_role','customer_jarvis_v2_runtime']){
   for(const sql of [sourceRead,sourceComplete,'select * from customer_private.ci_v2_source_provenance','select customer_private.ci_v2_source_identity_locked(null::uuid,null::uuid)'])await crossDeny(role,sql);
  }
  for(const role of [cfg.writer.role,cfg.reader.role]){
   for(const sql of [artifactRead,durableRead,'select * from customer_private.ci_dreview_artifact','select * from customer_private.ci_html_artifact','set role ci_dreview_stager','set role ci_artifact_runtime'])await crossDeny(role,sql);
  }
  for(const [name,mutation] of mutations){
   // Holder completes the original source receipt first; actual mutation
   // cannot commit until writer releases the precise locked authority row.
   const a=await seedSourceBoundary(query);
   await pair('writer','admin',async(w,m,track)=>{
    eq((await a.run(w.query)).status,200);const pending=m.query(...mutation(a));track(pending);
    await blocked(m.pid,w.pid);await finish(w,true);await pending;await finish(m,true);
   });
   eq(await count(a),1);eq((await reader(readSql,a.readArgs)).rows.length,0);
   // Mutation wins before completion. Pre-transport read may see the old
   // committed snapshot, but definer's row lock must wait and deny after commit.
   const b=await seedSourceBoundary(query);
   await pair('admin','writer',async(m,w,track)=>{
    await m.query(...mutation(b));const pending=b.run(w.query);track(pending);
    await blocked(w.pid,m.pid);await finish(m,true);eq((await pending).status,409);await finish(w,true);
   });
   eq(await count(b),0);
   eq((await query('select count(*)::int n from customer_private.jarvis_native_receipts where request_id=$1',[b.approval])).rows[0].n,0);
   console.log('Native row mutation ordering verified: '+name);
  }
  // Existing reader holds exactly the original owner/session until completion,
  // then the revocation wins future reads. Reverse interleaving also denies.
  const c=await seedSourceBoundary(query);eq((await c.run(writer)).status,200);
  await pair('reader','admin',async(r,m,track)=>{
   eq((await r.query(readSql,c.readArgs)).rows.length,1);const pending=m.query(...mutations[0][1](c));track(pending);
   await blocked(m.pid,r.pid);await finish(r,true);await pending;await finish(m,true);
  });
  eq((await reader(readSql,c.readArgs)).rows.length,0);
  const d=await seedSourceBoundary(query);eq((await d.run(writer)).status,200);
  await pair('admin','reader',async(m,r,track)=>{
   await m.query(...mutations[0][1](d));const pending=r.query(readSql,d.readArgs);track(pending);
   await blocked(r.pid,m.pid);await finish(m,true);eq((await pending).rows.length,0);await finish(r,true);
  });
  // Source read after a row lock wait crossing real session expiry must deny:
  // lock grant (without changing it) while session is temporarily valid.
  const e=await seedSourceBoundary(query);eq((await e.run(writer)).status,200);
  await query("update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1",[e.session]);
  await pair('admin','reader',async(m,r,track)=>{
   await m.query('select tenant_id from customer_private.jarvis_native_capability_grants where tenant_id=$1 for update',[e.tenant]);
   const pending=r.query(readSql,e.readArgs);track(pending);await blocked(r.pid,m.pid);
   let expired=false;for(let i=0;i<200;i++){expired=(await query('select not_after<=clock_timestamp() x from auth.sessions where id=$1',[e.session])).rows[0].x;if(expired)break;await delay(20)}
   eq(expired,true);await finish(m,true);eq((await pending).rows.length,0);await finish(r,true);
  });
  console.log('Native source boundary PASS: '+checks+' assertions; actual Auth row/session, owner membership and grant ordering, NOT all external Auth revocation semantics.');
 }finally{await Promise.all([admin.end(),...Object.values(cfg).map(c=>c.pool.end())])}
}
