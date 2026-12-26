// Manual live OTP and REST test. Never store codes or tokens in the repo or logs.
import assert from 'node:assert/strict';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {makeClient} from './account.mjs';
import {makeAccountReader,makeInviteCheck} from '../visitor-ai/customer-account.mjs';
const url='https://nflwfylmyhyxsdozkkwy.supabase.co';
const key=process.env.CUSTOMER_PUBLISHABLE_KEY;
const emails=[process.env.PILOT_EMAIL_A,process.env.PILOT_EMAIL_B];
const tenants=['71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002'];
const options=process.argv.slice(2);
if(options.some(x=>!['--pilot=A','--pilot=B','--received','--gateway'].includes(x))||
   options.filter(x=>x.startsWith('--pilot=')).length>1)throw Error('Use --pilot=A or --pilot=B, optionally --received and --gateway.');
const pilots=options.includes('--pilot=A')?[0]:options.includes('--pilot=B')?[1]:[0,1];
if(!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(key||'')||pilots.map(i=>emails[i]).some(x=>!x||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))||(pilots.length===2&&emails[0].toLowerCase()===emails[1].toLowerCase()))throw Error('Provide the selected invited email addresses and the dedicated publishable key.');
if(!process.stdin.isTTY)throw Error('Use an interactive terminal. Never pass a proof through a command line.');
const silent=new Writable({write(_chunk,_encoding,done){done()}});
const rl=createInterface({input:process.stdin,output:silent,terminal:true,historySize:0});
const client=makeClient({available:true,url,key});
const tokens=[];
const request=(path,{token,body,method='GET'}={})=>fetch(url+path,{method,headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
const env={CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:url,CUSTOMER_SUPABASE_PUBLISHABLE_KEY:key};
const reader=makeAccountReader({env});
const tables=['customer_workspace_items','customer_file_nodes','customer_comms_records'];
let passed=0;
function check(condition,label){assert.ok(condition,label);passed++;console.log('PASS '+label)}
try{
 check(await makeInviteCheck({env})(),'Provider allows only invited, verified email identities');
 for(const i of pilots){
  const label=i===0?'A':'B',email=emails[i],tenant=tenants[i],foreign=tenants[1-i];
  if(!options.includes('--received')){
   const send=await request('/auth/v1/otp',{method:'POST',body:{email,create_user:false}});
   if(send.status===429)console.error('Delivery limit reached. Resume just this identity with --pilot='+label+' after the cooldown.');
   check(send.ok,'OTP request '+label);
  }
  process.stdout.write('Enter the email code or copy the link for pilot '+label+' (hidden) > ');
  const proof=await rl.question('');
  console.log();
  const session=await client.verify(email,proof);
  const token=session.token;tokens.push(token);
  const account=await reader('Bearer '+token);
  check(account.status===200&&account.body.userId===session.userId&&account.body.memberships.length===1&&account.body.memberships[0].role==='member'&&account.body.memberships[0].tenantId===tenant,'Verified membership '+label);
  if(options.includes('--gateway')){
   const response=await fetch('https://maschine-os-jarvis-api.onrender.com/account/me',{
    method:'GET',headers:{Origin:'https://maschine-os-portfolio-preview.onrender.com',Authorization:'Bearer '+token},
    redirect:'error',cache:'no-store',signal:AbortSignal.timeout(60000)
   });
   const result=response.ok?await response.json():null;
   check(response.status===200&&result?.userId===session.userId&&result?.memberships?.length===1&&
    result.memberships[0].role==='member'&&result.memberships[0].tenantId===tenant,'Deployed gateway '+label);
  }
  for(const table of [...tables,'customer_memberships']){
   const own=await request('/rest/v1/'+table+'?select=tenant_id&tenant_id=eq.'+tenant,{token});
   check(own.ok,'REST own request '+label+' '+table);
   const rows=await own.json();
   check(Array.isArray(rows)&&rows.length>0&&rows.every(r=>r.tenant_id===tenant),'REST own fixture '+label+' '+table);
   const cross=await request('/rest/v1/'+table+'?select=tenant_id&tenant_id=eq.'+foreign,{token});
   check(cross.ok&&Array.isArray(await cross.clone().json())&&(await cross.json()).length===0,'REST cross-tenant denied '+label+' '+table);
   const unfiltered=await request('/rest/v1/'+table+'?select=tenant_id&limit=100',{token});
   const all=unfiltered.ok?await unfiltered.json():null;
   check(Array.isArray(all)&&all.length>0&&all.every(r=>r.tenant_id===tenant),'REST unfiltered isolation '+label+' '+table);
  }
 }
 for(const table of [...tables,'customer_memberships','customer_tenants']){
  const r=await request('/rest/v1/'+table+'?select='+(table==='customer_memberships'?'tenant_id':'id')+'&limit=1');
  check([401,403].includes(r.status),'Unauthenticated REST denied '+table);
 }
}catch{
 console.error('Pilot check failed. Verify Auth settings, membership and API exposure.');
 process.exitCode=1;
}finally{
 for(const token of tokens){
  try{
   await client.logout(token);
   const r=await request('/rest/v1/customer_memberships?select=tenant_id&limit=1',{token});
   check([401,403].includes(r.status)||(r.ok&&JSON.stringify(await r.json())==='[]'),'Signed-out session loses data access');
  }catch{console.error('Session revocation not confirmed.');process.exitCode=1}
 }
 rl.close();
}
if(!process.exitCode)console.log('LIVE EMAIL AUTH AND READ-ISOLATION PASS ('+pilots.map(i=>i?'B':'A').join(', ')+') — '+passed+' checks. No business writes or model calls.');
