// Disposable native PG qualification, after earlier source boundary fixture.
// No real mission, production route, actual approval or hosted storage.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {seedSourceBoundary} from './ci-v2-source-boundary-fixture.mjs';
import {seedPlannedStep,pendingIntentScope,checkPendingIntent} from './ci-v2-pending-intent-fixture.mjs';
import {makePendingIntentReview} from './jarvis-v2-pending-intent-review.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
export async function checkCustomerPendingIntentNative({query,Pool}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required.');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v2-pending-intent-review.sql',import.meta.url),'utf8'));
 const password=randomBytes(32).toString('hex'),role='ci_v2_intent_runtime',login='ci_v2_intent_login';
 await query("create role "+login+" login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant "+role+" to "+login+" with inherit false,set true");
 const base={host:'localhost',port:5432,database:'customer_ci',ssl:false,max:3,connectionTimeoutMillis:5000,statement_timeout:9000};
 const admin=new Pool({...base,user:'postgres',password:process.env.PGPASSWORD}),pool=new Pool({...base,user:login,password});
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const connect=async()=>{const c=await pool.connect();try{await c.query('begin');await c.query('set local role '+role);const {rows:[r]}=await c.query('select pg_backend_pid() pid,current_user runtime,session_user login');eq({runtime:r.runtime,login:r.login},{runtime:role,login});return {c,pid:r.pid,finished:false,query:(s,v=[])=>c.query(s,v)}}catch(e){c.release(true);throw e}};
 const finish=async(x,commit=false)=>{if(x&&!x.finished)try{await x.c.query(commit?'commit':'rollback')}finally{x.finished=true}};
 const close=async x=>{if(x)try{await finish(x)}finally{x.c.release()}};
 const intent=async(s,v=[])=>{const x=await connect();try{const r=await x.query(s,v);await finish(x,true);return r}finally{await close(x)}};
 const roleQuery=async(which,s,v=[])=>{if(which===role)return intent(s,v);const c=await admin.connect();try{await c.query('begin');await c.query('set local role '+which);const r=await c.query(s,v);await c.query('commit');return r}catch(e){await c.query('rollback');throw e}finally{c.release()}};
 const writer=(s,v)=>roleQuery('ci_v2_source_writer',s,v);
 try{
  eq((await query('select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1',[login])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true});
  eq((await query("select pg_get_userbyid(roleid) role,inherit_option,set_option,admin_option from pg_auth_members where member=$1::regrole",[login])).rows,[{role,inherit_option:false,set_option:true,admin_option:false}]);
  checks+=await checkPendingIntent({query,writer,intent,roleQuery});
  const fixture=await seedSourceBoundary(query);await seedPlannedStep(query,fixture);eq((await fixture.run(writer)).status,200);
  let a,b,pending;
  try{
   a=await connect();b=await connect();
   const x=makePendingIntentReview({query:a.query,authenticatedScope:pendingIntentScope(fixture)}),y=makePendingIntentReview({query:b.query,authenticatedScope:pendingIntentScope(fixture)});
   const first=await x.issue();eq(first.intentState,'pending_review');
   pending=y.issue();void pending.catch(()=>{});
   let blocked=false;
   for(let i=0;i<150;i++){blocked=(await query('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[b.pid,a.pid])).rows[0].blocked;if(blocked)break;await delay(20)}
   eq(blocked,true);await finish(a,true);await assert.rejects(pending);checks++;await finish(b,true);
   eq((await query('select count(*)::int n from customer_private.ci_v2_pending_source_intent where request_id=$1',[fixture.approval])).rows[0].n,1);
  }finally{await finish(a);await finish(b);if(pending)await pending.catch(()=>{});await close(a);await close(b)}
  console.log('Native pending intent fixture PASS: '+checks+' assertions; actual duplicate issue lock; synthetic planner provenance only.');
 }finally{await Promise.all([admin.end(),pool.end()])}
}
