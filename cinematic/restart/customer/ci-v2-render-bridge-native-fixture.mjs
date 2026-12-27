// Disposable native PG full synthetic chain, after existing pending-intent fixture.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {seedSourceBoundary} from './ci-v2-source-boundary-fixture.mjs';
import {seedPlannedStep,pendingIntentScope} from './ci-v2-pending-intent-fixture.mjs';
import {makeDisposableRenderBridge} from './jarvis-v2-disposable-render-bridge.mjs';
import {checkRenderBridge} from './ci-v2-render-bridge-fixture.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkCustomerRenderBridgeNative({query,Pool}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required.');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v2-render-bridge-fixture.sql',import.meta.url),'utf8'));
 const password=randomBytes(32).toString('hex'),role='ci_v2_bridge_renderer',login='ci_v2_bridge_login';
 await query("create role "+login+" login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant "+role+" to "+login+" with inherit false,set true");
 const base={host:'localhost',port:5432,database:'customer_ci',ssl:false,max:4,connectionTimeoutMillis:5000,statement_timeout:9000};
 const admin=new Pool({...base,user:'postgres',password:process.env.PGPASSWORD}),pool=new Pool({...base,user:login,password});
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const connect=async(which)=>{const actual=which===role,c=await (actual?pool:admin).connect();try{await c.query('begin');await c.query('set local role '+which);const {rows:[r]}=await c.query('select pg_backend_pid() pid,current_user runtime,session_user login');eq({runtime:r.runtime,login:r.login},{runtime:which,login:actual?login:'postgres'});return {c,pid:r.pid,finished:false,query:(s,v=[])=>c.query(s,v)}}catch(e){c.release(true);throw e}};
 const finish=async(x,commit=false)=>{if(x&&!x.finished)try{await x.c.query(commit?'commit':'rollback')}finally{x.finished=true}};
 const close=async x=>{if(x)try{await finish(x)}finally{x.c.release()}};
 const roleQuery=async(which,s,v=[])=>{const x=await connect(which);try{const r=await x.query(s,v);await finish(x,true);return r}finally{await close(x)}};
 const writer=(s,v)=>roleQuery('ci_v2_source_writer',s,v),intent=(s,v)=>roleQuery('ci_v2_intent_runtime',s,v),renderer=(s,v)=>roleQuery(role,s,v),stager=(s,v)=>roleQuery('ci_dreview_stager',s,v),reviewer=(s,v)=>roleQuery('ci_dreview_reviewer',s,v);
 const claimSql='select customer_private.ci_dreview_claim($1,$2,$3,$4,$5,$6,$7,$8) x',revokeSql='select customer_private.ci_dreview_revoke_review($1,$2,$3,$4,$5,$6) x';
 const blocked=async(waiter,holder)=>{for(let i=0;i<150;i++){if((await query('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[waiter,holder])).rows[0].blocked){checks++;return}await delay(20)}throw Error('Actual PostgreSQL blocking relationship not observed')};
 try{
  eq((await query('select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1',[login])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true});
  eq((await query("select pg_get_userbyid(roleid) role,inherit_option,set_option,admin_option from pg_auth_members where member=$1::regrole",[login])).rows,[{role,inherit_option:false,set_option:true,admin_option:false}]);
  checks+=await checkRenderBridge({query,writer,intent,renderer,stager,reviewer,roleQuery});
  for(const claimFirst of [true,false]){
   const x=await seedSourceBoundary(query);await seedPlannedStep(query,x);eq((await x.run(writer)).status,200);
   const bridge=makeDisposableRenderBridge({authenticatedScope:pendingIntentScope(x),intentQuery:intent,rendererQuery:renderer,stagerQuery:stager,reviewerQuery:reviewer});
   const r=await bridge.begin(),d=await bridge.decide({reviewId:r.reviewId,reviewDigest:r.reviewDigest,challenge:r.challenge,decision:'approve_render'});
   const args=[r.reviewId,x.tenant,x.order,x.user,x.session,r.reviewDigest];
   let a,b,pending;
   try{
    a=await connect(claimFirst?'ci_dreview_stager':'ci_dreview_reviewer');b=await connect(claimFirst?'ci_dreview_reviewer':'ci_dreview_stager');
    const first=await (claimFirst?a.query(claimSql,[...args,d.decisionDigest,r.previewBytes]):a.query(revokeSql,args));
    if(claimFirst)eq(first.rows[0].x.state,'claimed_review_fixture');else eq(first.rows[0].x,true);
    pending=claimFirst?b.query(revokeSql,args):b.query(claimSql,[...args,d.decisionDigest,r.previewBytes]);void pending.catch(()=>{});
    await blocked(b.pid,a.pid);await finish(a,true);eq((await pending).rows[0].x,claimFirst?false:null);await finish(b,true);
    eq((await query('select count(*)::int n from customer_private.ci_dreview_artifact where review_id=$1',[r.reviewId])).rows[0].n,claimFirst?1:0);
   }finally{await finish(a);await finish(b);if(pending)await pending.catch(()=>{});await close(a);await close(b)}
  }
  console.log('Native full synthetic render bridge PASS: '+checks+' assertions; actual claim/revoke lock ordering, production authority off.');
 }finally{await Promise.all([admin.end(),pool.end()])}
}
