// Manual live OTP and REST test. Never store codes or tokens in the repo or logs.
import assert from 'node:assert/strict';
import {createInterface} from 'node:readline/promises';
import {makeAccountReader} from '../visitor-ai/customer-account.mjs';
const url='https://nflwfylmyhyxsdozkkwy.supabase.co';
const key=process.env.CUSTOMER_PUBLISHABLE_KEY;
const emails=[process.env.PILOT_EMAIL_A,process.env.PILOT_EMAIL_B];
const tenants=['71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002'];
if(!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(key||'')||emails.some(x=>!x||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))||emails[0].toLowerCase()===emails[1].toLowerCase())throw Error('Two distinct invited pilot emails and the dedicated publishable key are required.');
const rl=createInterface({input:process.stdin,output:process.stdout});
const tokens=[];
const request=(path,{token,body,method='GET'}={})=>fetch(url+path,{method,headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
const reader=makeAccountReader({env:{CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:url,CUSTOMER_SUPABASE_PUBLISHABLE_KEY:key}});
const tables=['customer_workspace_items','customer_file_nodes','customer_comms_records'];
let passed=0;
function check(condition,label){assert.ok(condition,label);passed++;console.log('PASS '+label)}
try{
 for(let i=0;i<2;i++){
  const label=i===0?'A':'B',email=emails[i],tenant=tenants[i],foreign=tenants[1-i];
  const send=await request('/auth/v1/otp',{method:'POST',body:{email,create_user:false}});
  check(send.ok,'OTP request '+label);
  const code=(await rl.question('Enter the six-digit email code for pilot '+label+': ')).trim();
  assert.match(code,/^\d{6}$/,'Invalid code format');
  const login=await request('/auth/v1/verify',{method:'POST',body:{email,token:code,type:'email'}});
  check(login.ok,'OTP verification '+label);
  const data=await login.json();
  assert.ok(typeof data.access_token==='string'&&data.access_token.length>20,'Missing access token');
  const token=data.access_token;tokens.push(token);
  const account=await reader('Bearer '+token);
  check(account.status===200&&account.body.memberships.length===1&&account.body.memberships[0].tenantId===tenant,'Verified membership '+label);
  for(const table of tables){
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
  const r=await request('/rest/v1/'+table+'?select=id&limit=1'.replace('select=id',table==='customer_memberships'?'select=tenant_id':'select=id'));
  check([401,403].includes(r.status),'Unauthenticated REST denied '+table);
 }
 console.log('LIVE OTP AND READ-ISOLATION PASS: '+passed+' checks. No writes or model calls.');
}catch(e){console.error('Pilot check failed; verify Auth settings, membership and API exposure. No tokens printed.');process.exitCode=1}
finally{for(const token of tokens){try{await request('/auth/v1/logout?scope=local',{method:'POST',token})}catch{}}rl.close()}
