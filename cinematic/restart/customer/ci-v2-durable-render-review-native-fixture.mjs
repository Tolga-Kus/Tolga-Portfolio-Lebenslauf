// Mandatory disposable native PostgreSQL multi-backend fixture only.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {seedDurableReview,digest,stageOp,decideOp,claimOp,revokeOp,readOp} from './ci-v2-durable-render-review-fixture.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkCustomerDurableRenderReviewNative({query,Pool,coreCommit}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required');
 const q=query;assert.deepEqual((await q('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await q(await readFile(new URL('./ci-v2-durable-render-review.sql',import.meta.url),'utf8'));
 const configs={stager:{login:'ci_dreview_stager_login',runtime:'ci_dreview_stager'},reviewer:{login:'ci_dreview_reviewer_login',runtime:'ci_dreview_reviewer'}};
 for(const c of Object.values(configs)){
  const password=randomBytes(32).toString('hex');
  await q("create role "+c.login+" login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant "+c.runtime+" to "+c.login+" with inherit false,set true");
  c.pool=new Pool({host:'localhost',port:5432,database:'customer_ci',user:c.login,password,ssl:false,max:4,connectionTimeoutMillis:5000,statement_timeout:8000});
 }
 const admin=new Pool({host:'localhost',port:5432,database:'customer_ci',user:'postgres',password:process.env.PGPASSWORD,ssl:false,max:2,connectionTimeoutMillis:5000,statement_timeout:8000});
 let checks=0;
 const check=(a,b)=>{assert.deepEqual(a,b);checks++},deny=async fn=>{await assert.rejects(fn,e=>e.code==='42501');checks++};
 const connect=async kind=>{const cfg=configs[kind],c=await cfg.pool.connect();try{await c.query('begin');await c.query('set local role '+cfg.runtime);const {rows:[r]}=await c.query("select pg_backend_pid() pid,current_user runtime,session_user login,current_database() db");check({runtime:r.runtime,login:r.login,db:r.db},{runtime:cfg.runtime,login:cfg.login,db:'customer_ci'});return {c,pid:r.pid,finished:false,query:(s,v=[])=>c.query(s,v)}}catch(e){c.release(true);throw e}};
 const finish=async(x,commit=false)=>{if(!x.finished){try{await x.c.query(commit?'commit':'rollback')}finally{x.finished=true}}};
 const close=async x=>{if(x)try{await finish(x)}finally{x.c.release()}};
 const txn=async(kind,fn)=>{const x=await connect(kind);try{const r=await fn(x.query);await finish(x,true);return r}finally{await close(x)}};
 const stage=p=>txn('stager',query=>stageOp(query,p)),decide=(p,d)=>txn('reviewer',query=>decideOp(query,p,d)),claim=(p,d)=>txn('stager',query=>claimOp(query,p,d)),revoke=p=>txn('reviewer',query=>revokeOp(query,p)),read=p=>txn('stager',query=>readOp(query,p));
 const stageExpected=p=>({reviewId:p.review,reviewDigest:p.reviewDigest,state:'pending_review_fixture'});
 const approved=(p,d)=>({reviewId:p.review,reviewDigest:p.reviewDigest,decisionDigest:d.decisionDigest,state:'approved_review_fixture'});
 const receipt=(p,d)=>({reviewId:p.review,reviewDigest:p.reviewDigest,decisionDigest:d.decisionDigest,descriptor:p.descriptor,state:'claimed_review_fixture'});
 const seed=options=>seedDurableReview(q,coreCommit,options);
 const staged=async p=>{check(await stage(p),stageExpected(p));const d=await p.decision();check(await decide(p,d),approved(p,d));return d};
 const blocked=async(waiter,holder)=>{assert.notEqual(waiter,holder);for(let n=0;n<100;n++){const {rows:[r]}=await q('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[waiter,holder]);if(r.blocked){checks++;return}await delay(20)}throw Error('Actual PostgreSQL blocking relationship not observed')};
 // Real concurrent backend waiter; close holder before waiting on any error.
 const race=async(k1,k2,work)=>{let a,b,pending;try{a=await connect(k1);b=await connect(k2);await work(a,b,p=>{pending=p;void p.catch(()=>{})})}finally{try{await close(a)}finally{if(pending)await pending.catch(()=>{});await close(b)}}};
 const expires=async session=>{for(let n=0;n<180;n++){if((await q('select not_after<=clock_timestamp() x from auth.sessions where id=$1',[session])).rows[0].x)return;await delay(20)}throw Error('Session did not reach actual expiry')};
 try{
  const prior=(await q("select (select count(*)::int from customer_private.ci_render_approval) n,(select count(*)::int from customer_private.ci_html_artifact) a")).rows[0];
  const a=await seed(),b=await seed();
  for(const [kind,cfg] of Object.entries(configs)){
   check((await q("select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1",[cfg.login])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true});
   check((await q("select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1",[cfg.runtime])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:false});
   check((await q("select pg_get_userbyid(roleid) as role,inherit_option,set_option,admin_option from pg_auth_members where member=$1::regrole",[cfg.login])).rows,[{role:cfg.runtime,inherit_option:false,set_option:true,admin_option:false}]);
   await deny(()=>kind==='stager'?stageOp((s,v)=>cfg.pool.query(s,v),a):revokeOp((s,v)=>cfg.pool.query(s,v),a));
   for(const sql of ['select * from customer_private.ci_dreview_pending','select * from customer_private.ci_dreview_artifact','select * from customer_private.jarvis_native_approvals','select * from customer_private.ci_render_approval','select customer_private.ci_artifact_resolve(null,null,null,null,null)','select * from auth.sessions',"select customer_private.ci_dreview_descriptor('{}'::jsonb)",'set role ci_dreview_definer'])await deny(()=>txn(kind,query=>query(sql)));
  }
  await deny(()=>txn('reviewer',query=>stageOp(query,a)));
  await deny(()=>txn('reviewer',query=>claimOp(query,a,{decisionDigest:'0'.repeat(64)})));
  await deny(()=>txn('reviewer',query=>readOp(query,a)));
  await deny(()=>txn('stager',query=>revokeOp(query,a)));
  await deny(()=>txn('stager',query=>decideOp(query,a,{decisionBytes:Buffer.from('{}'),decisionDigest:'0'.repeat(64)})));
  const oldRoles=['anon','authenticated','service_role','customer_worker_runtime','customer_jarvis_runtime','customer_jarvis_v2_runtime','ci_artifact_runtime'];
  for(const role of oldRoles){
   const acl=(await q("select has_table_privilege($1,'customer_private.ci_dreview_artifact','SELECT') as direct,has_function_privilege($1,'customer_private.ci_dreview_claim(uuid,uuid,uuid,uuid,uuid,text,text,bytea)','EXECUTE') as invoke",[role])).rows[0];check(acl,{direct:false,invoke:false});
   const c=await admin.connect();try{await c.query('begin');await c.query('set local role '+role);await deny(()=>c.query('select * from customer_private.ci_dreview_artifact'))}finally{try{await c.query('rollback')}finally{c.release()}}
  }
  // Exact canonical envelope rejects whitespace/duplicate keys even if hash is recomputed.
  for(const raw of [' '+a.envelopeBytes.toString('utf8'),a.envelopeBytes.toString('utf8').replace('{"schemaVersion":1,','{"schemaVersion":1,"schemaVersion":1,')]){
   const bytes=Buffer.from(raw);check(await txn('stager',q=>stageOp(q,a,bytes,digest(bytes))),null);
  }
  check(await txn('stager',q=>stageOp(q,{...a,scope:[b.tenant,...a.scope.slice(1)]})),null);
  // One pending stage, competing real transaction blocks until winner commits.
  await race('stager','stager',async(x,y,track)=>{
   check(await stageOp(x.query,a),stageExpected(a));const waiting=stageOp(y.query,a);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,null);await finish(y,true);
  });
  const d=await a.decision();
  check(await txn('reviewer',q=>decideOp(q,a,d,'0'.repeat(64))),null);
  for(let i=0;i<5;i++){const args=[...a.args];args[i]=b.args[i];check(await txn('reviewer',q=>decideOp(q,{...a,args},d)),null);check(await claim({...a,args},d),null);check(await read({...a,args}),null);check(await revoke({...a,args}),false)}
  await race('reviewer','reviewer',async(x,y,track)=>{
   check(await decideOp(x.query,a,d),approved(a,d));const waiting=decideOp(y.query,a,d);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,null);await finish(y,true);
  });
  check(await read(a),null);const changed=Buffer.from(a.html);changed[0]^=1;check(await txn('stager',q=>claimOp(q,a,d,changed)),null);
  await race('stager','stager',async(x,y,track)=>{
   check(await claimOp(x.query,a,d),receipt(a,d));const waiting=claimOp(y.query,a,d);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,null);await finish(y,true);
  });
  check(await read(a),receipt(a,d));check(await revoke(a),false);
  check((await q("select encode(sha256(html),'hex') h,octet_length(html) n,descriptor from customer_private.ci_dreview_artifact where review_id=$1",[a.review])).rows[0],{h:digest(a.html),n:a.html.length,descriptor:a.descriptor});
  // Rollback actual stage, decision and claim transactions.
  let x=await connect('stager');try{check(await stageOp(x.query,b),stageExpected(b))}finally{await close(x)}check(await stage(b),stageExpected(b));
  const bd=await b.decision();x=await connect('reviewer');try{check(await decideOp(x.query,b,bd),approved(b,bd))}finally{await close(x)}check(await decide(b,bd),approved(b,bd));
  x=await connect('stager');try{check(await claimOp(x.query,b,bd),receipt(b,bd))}finally{await close(x)}check(await read(b),null);check(await claim(b,bd),receipt(b,bd));
  // Reverse lock order: real reviewer revocation first prevents claim.
  const c=await seed(),cd=await staged(c);
  await race('reviewer','stager',async(x,y,track)=>{
   check(await revokeOp(x.query,c),true);const waiting=claimOp(y.query,c,cd);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,null);await finish(y,true);
  });check(await read(c),null);
  const e=await seed(),ed=await staged(e);
  await race('stager','reviewer',async(x,y,track)=>{
   check(await claimOp(x.query,e,ed),receipt(e,ed));const waiting=revokeOp(y.query,e);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,false);await finish(y,true);
  });check(await read(e),receipt(e,ed));
  // Two distinct approved reviews with a deliberate admin fixture artifact ID
  // collision. The contender waits on the global identity lock, not a stale
  // insert/authorization snapshot, and may not claim the other artifact.
  const f=await seed(),g=await seed({collisionArtifact:f.descriptor.artifactId}),fd=await staged(f),gd=await staged(g);
  await race('stager','stager',async(x,y,track)=>{
   check(await claimOp(x.query,f,fd),receipt(f,fd));const waiting=claimOp(y.query,g,gd);track(waiting);await blocked(y.pid,x.pid);await finish(x,true);check(await waiting,null);await finish(y,true);
  });check(await read(g),null);
  // Expiry while actually blocked on disjoint review but same version ID.
  // Holder rolls back; even with no collision left, expired waiter must deny.
  const h=await seed(),i=await seed({collisionVersion:h.descriptor.versionId}),hd=await staged(h),id=await staged(i);
  await race('stager','stager',async(x,y,track)=>{
   check(await claimOp(x.query,h,hd),receipt(h,hd));
   await q("update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1",[i.session]);
   const waiting=claimOp(y.query,i,id);track(waiting);await blocked(y.pid,x.pid);
   check((await q('select not_after>clock_timestamp() x from auth.sessions where id=$1',[i.session])).rows[0].x,true);await expires(i.session);
   await finish(x,false);check(await waiting,null);await finish(y,true);
  });check(await read(h),null);check(await read(i),null);
  // Expiry while waiting on the same review lock, independent session clock.
  const j=await seed(),jd=await staged(j),holder=await admin.connect();let waiter,waiting;
  try{
   await holder.query('begin');const hp=(await holder.query('select pg_backend_pid() pid')).rows[0].pid;
   await holder.query("select pg_advisory_xact_lock(hashtextextended('ci_dreview:'||$1::text,0))",[j.review]);
   await q("update auth.sessions set not_after=clock_timestamp()+interval '2 seconds' where id=$1",[j.session]);
   waiter=await connect('stager');waiting=claimOp(waiter.query,j,jd);void waiting.catch(()=>{});await blocked(waiter.pid,hp);check((await q('select not_after>clock_timestamp() x from auth.sessions where id=$1',[j.session])).rows[0].x,true);await expires(j.session);
   await holder.query('commit');check(await waiting,null);await finish(waiter,true);
  }finally{try{await holder.query('rollback')}finally{holder.release()}if(waiting)await waiting.catch(()=>{});await close(waiter)}
  check(await read(j),null);
  const malformed=await seed({invalidHtml:Buffer.from([0xc3,0x28])}),md=await staged(malformed);check(await claim(malformed,md),null);check(await read(malformed),null);
  const k=await seed(),kd=await staged(k);await q('update customer_private.jarvis_native_capability_grants set enabled=false where tenant_id=$1',[k.tenant]);await q("update customer_private.ci_dreview_intent set expires_at=clock_timestamp()-interval '1 second' where id=$1",[k.intent]);
  check(await claim(k,kd),null);check(await revoke(k),true);check(await claim(k,kd),null);
  check((await q("select (select count(*)::int from customer_private.ci_render_approval) n,(select count(*)::int from customer_private.ci_html_artifact) a")).rows[0],prior);
  console.log('Durable render review native PostgreSQL PASS:',checks,'assertions, separate stager/reviewer login and runtime, observed blockers, exact handshake bytes, no hosted effects.');
 }finally{for(const cfg of Object.values(configs))await cfg.pool.end();await admin.end()}
}
