// Disposable native PostgreSQL only. No hosted database, provider or real user.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const pause=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkCustomerPrivateArtifactNative({query,Pool,coreCommit}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v2-private-artifact-review.sql',import.meta.url),'utf8'));
 const password=randomBytes(32).toString('hex');
 await query("create role ci_artifact_login login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant ci_artifact_runtime to ci_artifact_login with inherit false,set true");
 // Separate test login has no direct privileges. A service_role fixture may
 // not exist in this isolated bootstrap, create it only when absent.
 if(!(await query("select 1 from pg_roles where rolname='service_role'")).rowCount)await query('create role service_role nologin bypassrls');
 const pool=new Pool({host:'localhost',port:5432,database:'customer_ci',user:'ci_artifact_login',password,ssl:false,max:4,connectionTimeoutMillis:5000,statement_timeout:8000});
 const admin=new Pool({host:'localhost',port:5432,database:'customer_ci',user:'postgres',password:process.env.PGPASSWORD,ssl:false,max:2,connectionTimeoutMillis:5000,statement_timeout:8000});
 const q=query,html='<!doctype html><title>Synthetic</title>',commit=coreCommit;
 const hash=s=>createHash('sha256').update(s).digest('hex');
 let checks=0;
 const check=(a,b)=>{assert.deepEqual(a,b);checks++};
 const deny=async fn=>{await assert.rejects(fn,e=>e.code==='42501');checks++};
 const connect=async()=>{const c=await pool.connect();try{await c.query('begin');await c.query('set local role ci_artifact_runtime');const v=(await c.query("select pg_backend_pid() pid,current_user runtime,session_user login,current_database() db")).rows[0];assert.equal(v.runtime,'ci_artifact_runtime');assert.equal(v.login,'ci_artifact_login');assert.equal(v.db,'customer_ci');return {c,pid:v.pid}}catch(e){c.release(true);throw e}};
 const transact=async(fn)=>{const x=await connect();try{const r=await fn(x.c);await x.c.query('commit');return r}catch(e){await x.c.query('rollback');throw e}finally{x.c.release()}};
 const rollback=async(x)=>{try{await x.c.query('rollback')}finally{x.c.release()}};
 const resolve=async(c,p)=>(await c.query('select customer_private.ci_artifact_resolve($1,$2,$3,$4,$5) x',p.args)).rows[0].x;
 const put=async(c,p,e=p.expected,h=html)=>(await c.query("select customer_private.ci_artifact_commit($1,$2,$3,$4,$5,$6::jsonb,decode($7,'hex')) x",[...p.args,JSON.stringify(e),Buffer.from(h).toString('hex')])).rows[0].x;
 const get=async(c,p)=>(await c.query("select descriptor,encode(html,'hex') hex from customer_private.ci_artifact_read($1,$2,$3,$4,$5,$6,$7)",[...p.args,p.artifact,p.version])).rows;
 const blocker=async(waiter,holder)=>{assert.notEqual(waiter,holder);for(let n=0;n<100;n++){const {rows:[r]}=await q('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[waiter,holder]);if(r.blocked){checks++;return}await pause(20)}throw Error('Actual PostgreSQL blocking relationship not observed')};
 const lock=async(c,id)=>c.query('select pg_advisory_xact_lock(hashtextextended($1,0))',[id]);
 const scheduled=async(work)=>{let a,b,pending;try{a=await connect();b=await connect();await work(a,b,p=>{pending=p;void pending.catch(()=>{})});}finally{if(a)await rollback(a);if(pending)await pending.catch(()=>{});if(b)await rollback(b)}};
 try{
 async function seed(n,{collision=null}={}){
  const [user,session,tenant,order,approval,render,artifact,version,result,mission]=Array.from({length:10},()=>randomUUID());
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

 const a=await seed(10),b=await seed(30),c=await seed(50,{collision:a.artifact}),d=await seed(70),e=await seed(90),f=await seed(110),g=await seed(130);
 // Native direct and role ACL checks. Each failing statement isolated.
 for(const sql of ['select * from customer_private.ci_html_artifact','select * from customer_private.ci_render_approval','select * from customer_private.jarvis_native_approvals','select * from auth.sessions','select customer_private.ci_artifact_identity_now(null,null)','set role ci_artifact_definer','delete from customer_private.ci_html_artifact'])await deny(()=>transact(c=>c.query(sql)));
 const roles=(await q("select rolname,rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname in ('ci_artifact_login','ci_artifact_runtime','ci_artifact_definer') order by rolname")).rows;
 check(roles,[{rolname:'ci_artifact_definer',rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:false},{rolname:'ci_artifact_login',rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true},{rolname:'ci_artifact_runtime',rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:false}]);
 check((await q("select pg_get_userbyid(roleid) as role,inherit_option,set_option,admin_option from pg_auth_members where member='ci_artifact_login'::regrole")).rows,[{role:'ci_artifact_runtime',inherit_option:false,set_option:true,admin_option:false}]);
 for(const role of ['anon','authenticated','service_role','customer_worker_runtime','customer_jarvis_runtime','customer_jarvis_v2_runtime']){
  const v=(await q("select has_table_privilege($1,'customer_private.ci_html_artifact','SELECT') as direct,has_function_privilege($1,'customer_private.ci_artifact_resolve(uuid,uuid,uuid,uuid,uuid)','EXECUTE') as invoke",[role])).rows[0];
  check(v,{direct:false,invoke:false});
  // These existing fixture roles are not real separate login identities;
  // catalog and actual SET LOCAL ROLE SQL denial supplement the genuine
  // separate ci_artifact_login test above, not a role-escalation proof.
  for(const sql of ['select * from customer_private.ci_html_artifact','select customer_private.ci_artifact_resolve(null,null,null,null,null)']){
   const client=await admin.connect();try{await client.query('begin');await client.query('set local role '+role);await deny(()=>client.query(sql))}finally{try{await client.query('rollback')}finally{client.release()}}
  }
 }
 check(await transact(c=>resolve(c,a)),a.expected);
 for(let i=0;i<5;i++){const args=[...a.args];args[i]=b.args[i];check(await transact(c=>resolve(c,{...a,args})),null);check(await transact(c=>put(c,{...a,args})),null);check(await transact(c=>get(c,{...a,args})),[])}
 check(await transact(c=>put(c,a,{...a.expected,mimeType:'text/plain'})),null);check(await transact(c=>put(c,a,a.expected,'different')),null);
 // Exact replay: waiter really blocks on same approval transaction.
 await scheduled(async(x,y,track)=>{
  check(await put(x.c,a),a.expected);
  const p=put(y.c,a);track(p);await blocker(y.pid,x.pid);
  await x.c.query('commit');check(await p,a.expected);await y.c.query('commit');
 });
 check(await transact(c=>get(c,a)),[{descriptor:a.expected,hex:Buffer.from(html).toString('hex')}]);
 // Global artifact-ID collision with distinct approvals and separate locks.
 const h=await seed(150),j=await seed(170,{collision:h.artifact});
 await scheduled(async(x,y,track)=>{
  check(await put(x.c,h),h.expected);
  const p=put(y.c,j);track(p);await blocker(y.pid,x.pid);
  await x.c.query('commit');check(await p,null);await y.c.query('commit');
 });
 check(await transact(c=>get(c,j)),[]);
 // A conflicting pre-existing identity is not success even outside races.
 check(await transact(x=>put(x,c)),null);
 const rolled=await connect();try{check(await put(rolled.c,d),d.expected)}finally{await rollback(rolled)}
 check(await transact(c=>get(c,d)),[]);check(await transact(c=>put(c,d)),d.expected);
 // Revoke first: separate admin lock holder and actual runtime waiter.
 async function adminFirst(p,action,after,operation){
  const holder=await admin.connect();let waiter,waiting;try{
   await holder.query('begin');const hp=(await holder.query('select pg_backend_pid() pid')).rows[0].pid;
   await lock(holder,p.render);if(action)await action(holder);
   waiter=await connect();waiting=operation(waiter.c,p);void waiting.catch(()=>{});
   await blocker(waiter.pid,hp);if(after)await after(holder);
   await holder.query('commit');const r=await waiting;await waiter.c.query('commit');return r;
  }finally{try{await holder.query('rollback')}finally{holder.release()}if(waiting)await waiting.catch(()=>{});if(waiter)await rollback(waiter)}
 }
 check(await adminFirst(e,c=>c.query('insert into customer_private.ci_render_revoke values($1)',[e.render]),null,put),null);
 check(await transact(c=>resolve(c,e)),null);
 // Commit first: real runtime locks approval, admin revoker waits on same lock.
 const writer=await connect(),revoker=await admin.connect();let revoke;
 try{
  check(await put(writer.c,f),f.expected);await revoker.query('begin');const rp=(await revoker.query('select pg_backend_pid() pid')).rows[0].pid;
  revoke=lock(revoker,f.render);void revoke.catch(()=>{});await blocker(rp,writer.pid);await writer.c.query('commit');
  await revoke;await revoker.query('insert into customer_private.ci_render_revoke values($1)',[f.render]);await revoker.query('commit');
 }finally{await rollback(writer);if(revoke)await revoke.catch(()=>{});try{await revoker.query('rollback')}finally{revoker.release()}}
 check(await transact(c=>get(c,f)),[]);
 // Expiry while actually blocked. Update committed beforehand; observe wait
 // before expiration, then allow clock to pass expiry before releasing holder.
 await q("update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1",[g.session]);
 check(await adminFirst(g,null,async()=>{
  check((await q('select not_after>clock_timestamp() x from auth.sessions where id=$1',[g.session])).rows[0].x,true);
  for(let n=0;n<180;n++){if((await q('select not_after<=clock_timestamp() x from auth.sessions where id=$1',[g.session])).rows[0].x)return;await pause(20)}
  throw Error('Session did not reach actual expiry');
 },put),null);
 check(await transact(c=>get(c,g)),[]);
 check(await transact(c=>put(c,b)),b.expected);
 console.log('Private artifact native PostgreSQL PASS:',checks,'assertions, distinct login/runtime and observed blockers, no hosted effects.');
 }finally{await pool.end();await admin.end()}
}
