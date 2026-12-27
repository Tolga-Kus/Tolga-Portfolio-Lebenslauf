// Disposable actual PostgreSQL fixture; separate restricted login, distinct
// backend sessions and observed lock ordering. Never connect outside CI.
import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {checkConsumerReservations,reserveSql,table} from './ci-v3-consumer-reservation-fixture.mjs';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const hash=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
export async function checkCustomerV3ConsumerReservationNative({query,Pool}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required.');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v3-consumer-reservation-review.sql',import.meta.url),'utf8'));
 const password=randomBytes(32).toString('hex'),role='ci_v3_consumer_runtime',login='ci_v3_consumer_login';
 await query("create role "+login+" login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"';grant "+role+" to "+login+" with inherit false,set true");
 const base={host:'localhost',port:5432,database:'customer_ci',ssl:false,max:4,connectionTimeoutMillis:5000,statement_timeout:9000};
 const admin=new Pool({...base,user:'postgres',password:process.env.PGPASSWORD}),pool=new Pool({...base,user:login,password});
 let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const connect=async(which)=>{
  const actual=which===role,c=await (actual?pool:admin).connect();
  try{
   await c.query('begin');await c.query('set local role '+which);
   const {rows:[r]}=await c.query('select pg_backend_pid() pid,current_user runtime,session_user login');
   eq({runtime:r.runtime,login:r.login},{runtime:which,login:actual?login:'postgres'});
   return {c,pid:r.pid,finished:false,query:(s,v=[])=>c.query(s,v)};
  }catch(e){c.release(true);throw e}
 };
 const finish=async(x,commit=false)=>{if(x&&!x.finished)try{await x.c.query(commit?'commit':'rollback')}finally{x.finished=true}};
 const close=async x=>{if(x)try{await finish(x)}finally{x.c.release()}};
 const roleQuery=async(which,s,v=[])=>{const x=await connect(which);try{const r=await x.query(s,v);await finish(x,true);return r}finally{await close(x)}};
 const writer=(s,v)=>roleQuery(role,s,v);
 const count=async()=>Number((await query('select count(*) n from '+table)).rows[0].n);
 const blocked=async(waiter,holder)=>{for(let i=0;i<150;i++){if((await query('select $2::integer=any(pg_blocking_pids($1::integer)) blocked',[waiter,holder])).rows[0].blocked){checks++;return}await delay(20)}throw Error('Actual PostgreSQL blocking relationship not observed')};
 const args=prefix=>['request-key','link-key','request-hash','response-hash','authority','link'].map(s=>hash(prefix+'-'+s)).concat([Date.now(),Date.now()+60000]);
 const race=async(aArgs,bArgs,{commitFirst=true,expectedB=0}={})=>{
  let a,b,pending;
  try{
   a=await connect(role);b=await connect(role);assert.notEqual(a.pid,b.pid);checks++;
   eq((await a.query(reserveSql,aArgs)).rows.length,1);
   pending=b.query(reserveSql,bArgs);void pending.catch(()=>{});
   await blocked(b.pid,a.pid);
   await finish(a,commitFirst);
   eq((await pending).rows.length,expectedB);await finish(b,true);
  }finally{await finish(a);await finish(b);if(pending)await pending.catch(()=>{});await close(a);await close(b)}
 };
 try{
  eq((await query('select rolsuper,rolbypassrls,rolinherit,rolcanlogin from pg_roles where rolname=$1',[login])).rows[0],{rolsuper:false,rolbypassrls:false,rolinherit:false,rolcanlogin:true});
  eq((await query("select pg_get_userbyid(roleid) role,inherit_option,set_option,admin_option from pg_auth_members where member=$1::regrole",[login])).rows,[{role,inherit_option:false,set_option:true,admin_option:false}]);
  checks+=await checkConsumerReservations({query,writer,roleQuery,capacity:false});eq(await count(),3);
  const a=args('same-request');await race(a,a);eq(await count(),4);
  const x=args('same-link-first'),y=args('same-link-second');y[1]=x[1];await race(x,y);eq(await count(),5);
  const r=args('same-response-first'),s=args('same-response-second');s[3]=r[3];await race(r,s);eq(await count(),6);
  const roll=args('rollback');await race(roll,roll,{commitFirst:false,expectedB:1});eq(await count(),7);
  // Fill up to exactly 1023 under disposable admin; distinct competitors for
  // final slot prove the same table lock protects capacity, not just unique key.
  await query(`insert into ${table}(request_key,link_key,request_hash,response_hash,authority_digest,link_digest,issued_ms,source_expires_ms) select 'sha256:'||encode(sha256(convert_to('nr'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('nl'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('nq'||i,'UTF8')),'hex'),'sha256:'||encode(sha256(convert_to('ns'||i,'UTF8')),'hex'),'sha256:'||repeat('7',64),'sha256:'||repeat('8',64),1,2 from generate_series(1,1016)i`);
  eq(await count(),1023);
  await race(args('capacity-first'),args('capacity-second'));eq(await count(),1024);
  eq((await writer(reserveSql,args('beyond-capacity'))).rows.length,0);
  eq((await writer(reserveSql,a)).rows.length,0);eq(await count(),1024);
  console.log('Native V3 durable consumer reservation PASS: '+checks+' assertions; actual duplicate request/link/response and final capacity lock ordering; review only.');
 }finally{await Promise.all([admin.end(),pool.end()])}
}
