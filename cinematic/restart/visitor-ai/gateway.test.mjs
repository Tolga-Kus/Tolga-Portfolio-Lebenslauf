import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGateway,messagesFrom,lookup} from './gateway.mjs';
const beta='test-beta-code-not-a-real-secret-123456';
const origin='https://maschine-os-portfolio-preview.onrender.com';
test('validates roles, input size and public retrieval',()=>{
 assert.throws(()=>messagesFrom({messages:[{role:'system',content:'x'}]}));
 assert.throws(()=>messagesFrom({messages:[{role:'user',content:'x'.repeat(1001)}]}));
 assert.equal(messagesFrom({messages:[{role:'user',content:'Hallo'}]})[0].content,'Hallo');
 assert.ok(lookup('Logistik Warenfluss').some(x=>x.path==='/business/logistik.html'));
});
async function withServer(config,fn){
 const s=makeGateway(config);await new Promise(r=>s.listen(0,'127.0.0.1',r));
 try{await fn('http://127.0.0.1:'+s.address().port)}finally{await new Promise(r=>s.close(r))}
}
const ask=(base,headers={})=>fetch(base+'/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Jarvis-Beta':beta,...headers},body:JSON.stringify({messages:[{role:'user',content:'Logistik'}]})});
test('disabled by default; rejects foreign origins',async()=>{
 await withServer({env:{},upstream:()=>{throw Error('must not call')}},async base=>{
 assert.equal((await (await fetch(base+'/health')).json()).available,false);
 assert.equal((await ask(base)).status,503);
 assert.equal((await ask(base,{Origin:'https://example.org'})).status,403);
 });
});
test('mocked provider; fixed output limit and request cap',async()=>{
 let calls=0;
 await withServer({env:{JARVIS_CLOUD_ENABLED:'true',JARVIS_PROVIDER_KEY:'test-placeholder',JARVIS_MODEL:'test-model',JARVIS_REQUEST_CAP:'1',JARVIS_BETA_CODE:beta,JARVIS_PROVIDER_HARD_LIMIT_CONFIRMED:'true'},upstream:async(url,options)=>{
 calls++;const body=JSON.parse(options.body);assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(body.store,false);assert.equal(body.max_output_tokens,500);assert.equal(body.model,'test-model');assert.equal(body.tools,undefined);
 return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Testantwort'}]}]}),{status:200});
 }},async base=>{
 const res=await ask(base);assert.equal(res.status,200);assert.equal((await res.json()).text,'Testantwort');
 assert.equal((await ask(base)).status,429);assert.equal(calls,1);
 });
});

test('fails closed without hard limit confirmation or beta secret',async()=>{
 const env={JARVIS_CLOUD_ENABLED:'true',JARVIS_PROVIDER_KEY:'mock',JARVIS_MODEL:'mock',JARVIS_BETA_CODE:beta};
 await withServer({env,upstream:()=>{throw Error('must not call')}},async base=>assert.equal((await ask(base)).status,503));
 await withServer({env:{...env,JARVIS_PROVIDER_HARD_LIMIT_CONFIRMED:'true',JARVIS_BETA_CODE:''},upstream:()=>{throw Error('must not call')}},async base=>assert.equal((await ask(base)).status,503));
});
test('checks invitation before provider call and never exposes the secret',async()=>{
 let calls=0;
 const env={JARVIS_CLOUD_ENABLED:'true',JARVIS_PROVIDER_KEY:'mock-provider-key',JARVIS_MODEL:'mock',JARVIS_BETA_CODE:beta,JARVIS_PROVIDER_HARD_LIMIT_CONFIRMED:'true'};
 await withServer({env,upstream:async()=>{calls++;return new Response('{}',{status:429})}},async base=>{
  assert.equal((await ask(base,{'X-Jarvis-Beta':'wrong'})).status,401);assert.equal(calls,0);
  const probe=await fetch(base+'/beta-check',{method:'POST',headers:{Origin:origin,'X-Jarvis-Beta':beta}});assert.equal(probe.status,200);assert.equal(calls,0);
  const health=await (await fetch(base+'/health')).text();assert.ok(!health.includes(beta));assert.ok(!health.includes('mock-provider-key'));
  assert.equal((await ask(base)).status,429);assert.equal(calls,1);
 });
});

// Include V72 unit coverage in the existing Render test command.
import './customer-account.test.mjs';
test('account endpoint is isolated from beta and disabled by default',async()=>{
 await withServer({env:{},upstream:()=>assert.fail('network')},async base=>{
  assert.equal((await fetch(base+'/account/me',{headers:{Origin:origin}})).status,503);
  assert.equal((await fetch(base+'/account/me',{headers:{Origin:'https://example.org'}})).status,403);
 });
});

import './customer-model.test.mjs';
test('customer model HTTP endpoint is disabled by default and isolated from public beta',async()=>{
 await withServer({env:{},upstream:()=>assert.fail('provider called')},async base=>{
 const send=origin=>fetch(base+'/account/ask',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Jarvis-Beta':beta},body:JSON.stringify({tenantId:'11111111-1111-4111-8111-111111111111',question:'Test',approved:true})});
 assert.equal((await send(origin)).status,503);assert.equal((await send('https://example.org')).status,403);
 });
});

const customerEnv={CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',
 CUSTOMER_SUPABASE_URL:'https://nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_key_for_test'};
const inviteOnly={disable_signup:true,mailer_autoconfirm:false,external:{email:true,anonymous_users:false}};
test('no account config, lookup or model with open signup, auto-confirm, anonymous auth or unknown state',async()=>{
 for(const data of [{},null,{...inviteOnly,disable_signup:false},{...inviteOnly,mailer_autoconfirm:true},
 { ...inviteOnly,external:{email:true,anonymous_users:true}},{...inviteOnly,external:{email:false,anonymous_users:false}}]){
  let count=0;
  await withServer({env:customerEnv,upstream:async(url,options)=>{
   count++;assert.equal(url,customerEnv.CUSTOMER_SUPABASE_URL+'/auth/v1/settings');
   assert.equal(options.headers.Authorization,undefined);assert.equal(options.redirect,'error');
   if(!data)throw Error('private');
   return Response.json(data);
  }},async base=>{
   const headers={Origin:origin,Authorization:'Bearer abc.def.ghi'};
   for(const path of ['/account/config','/account/me','/account/ask']){
    const r=await fetch(base+path,{headers,method:path==='/account/ask'?'POST':'GET'});
    assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/private|sb_publishable/);
   }
   assert.equal(count,1);
  });
 }
});
test('account settings probe is cached briefly, respects CORS, and fails closed on a configuration change',async()=>{
 let time=1000,probes=0;
 await withServer({env:customerEnv,now:()=>time,upstream:async url=>{
   assert.equal(url,customerEnv.CUSTOMER_SUPABASE_URL+'/auth/v1/settings');
   return Response.json(++probes===1?inviteOnly:{...inviteOnly,disable_signup:false});
 }},async base=>{
  const config=(site=origin)=>fetch(base+'/account/config',{headers:{Origin:site}});
  assert.equal((await config('https://foreign.example')).status,403);assert.equal(probes,0);
  const responses=await Promise.all([config(),config()]);
  for(const r of responses){
   assert.equal(r.headers.get('access-control-allow-origin'),origin);assert.equal(r.status,200);
   const v=await r.json();assert.equal(v.available,true);assert.equal(v.model,false);assert.equal(v.files,false);assert.equal(v.agentQueue,false);
   assert.equal(v.url,customerEnv.CUSTOMER_SUPABASE_URL);
  }
  assert.equal(probes,1);time+=31000;
  assert.equal((await config()).status,503);assert.equal(probes,2);
 });
});

test('invited customer HTTP route checks each identity and its membership independently, including revocation',async()=>{
 const people=[
  {id:'11111111-1111-4111-8111-111111111111',tenant:'33333333-3333-4333-8333-333333333333'},
  {id:'22222222-2222-4222-8222-222222222222',tenant:'44444444-4444-4444-8444-444444444444'}
 ];
 let revoked=false;
 const upstream=async(url,{headers})=>{
  const u=new URL(url);
  assert.equal(u.origin,customerEnv.CUSTOMER_SUPABASE_URL);
  if(u.pathname==='/auth/v1/settings')return Response.json(inviteOnly);
  const person=people.find((_,i)=>headers.Authorization==='Bearer mock.pilot.'+i);
  if(!person)return Response.json({}, {status:401});
  if(u.pathname==='/auth/v1/user')return Response.json({
   id:person.id,is_anonymous:false,email_confirmed_at:'2026-12-14',
   user_metadata:{role:'owner',tenant_id:people[1].tenant},email:'hidden@example.invalid'
  });
  assert.equal(u.pathname,'/rest/v1/customer_memberships');
  assert.equal(u.searchParams.get('user_id'),'eq.'+person.id);
  assert.equal(u.searchParams.get('active'),'eq.true');
  return Response.json(revoked&&person===people[0]?[]:[{tenant_id:person.tenant,role:'member'}]);
 };
 await withServer({env:customerEnv,upstream},async base=>{
  const query=i=>fetch(base+'/account/me',{headers:{Origin:origin,Authorization:'Bearer mock.pilot.'+i}});
  const denied=await fetch(base+'/account/me',{headers:{Origin:origin,'X-Jarvis-Beta':beta}});
  assert.equal(denied.status,401);
  assert.equal((await query(2)).status,401);
  const responses=await Promise.all([query(0),query(1)]);
  for(const [index,response] of responses.entries()){
   assert.equal(response.status,200);
   assert.equal(response.headers.get('cache-control'),'no-store');
   assert.deepEqual(await response.json(),{userId:people[index].id,memberships:[{tenantId:people[index].tenant,role:'member'}]});
  }
  revoked=true;
  assert.equal((await query(0)).status,403);
  assert.equal((await query(1)).status,200);
 });
});

test('native customer exchange and history are disabled without dedicated runtime, even when flags are set',async()=>{
 const env={...customerEnv,CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'abcdefghijklmnopqrst',CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'01'.repeat(32)};
 await withServer({env,upstream:async url=>{
  assert.equal(url,customerEnv.CUSTOMER_SUPABASE_URL+'/auth/v1/settings');return Response.json(inviteOnly);
 }},async base=>{
  const config=await fetch(base+'/account/config',{headers:{Origin:origin}});
  assert.equal((await config.json()).nativeJarvis,false);
  for(const path of ['/account/native-jarvis/exchange','/account/native-jarvis/history']){
   const response=await fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'});
   assert.equal(response.status,503);
   const cross=await fetch(base+path,{method:'POST',headers:{Origin:'https://foreign.invalid','Content-Type':'application/json'},body:'{}'});
   assert.equal(cross.status,403);
  }
 });
});

import {calculate,handleCapabilityRequest} from './customer-capabilities.mjs';
test('V91 calculations and invalid inputs',()=>{
 assert.deepEqual(calculate('logistics.ramp.analysis',{planned:480,arrival:500,start:520,end:555}),{delayMinutes:20,waitMinutes:20,handlingMinutes:35});
 assert.equal(calculate('commerce.margin.analysis',{netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20}).resultBeforeTaxCents,6000);
 assert.equal(calculate('automation.roi.analysis',{minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000}).paybackMonths,0.79);
 assert.equal(calculate('automation.roi.analysis',{minutesSaved:0,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:100,setupCents:79000}).paybackMonths,null);
 assert.throws(()=>calculate('logistics.ramp.analysis',{planned:480,arrival:500,start:490,end:555}));
 assert.throws(()=>calculate('commerce.margin.analysis',{netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20,secret:'x'}));
 assert.throws(()=>calculate('email.inbox.read',{}));
});
test('V91 native catalog is historical and never authorizes owner operations',async()=>{
 const tenantId='11111111-1111-4111-8111-111111111111';
 const readAccount=async()=>({status:200,body:{memberships:[{tenantId,role:'member'}]}});
 const catalog=await handleCapabilityRequest({readAccount,body:{tenantId},mode:'catalog'});
 assert.equal(catalog.status,200);assert.equal(catalog.body.nativeCapabilities.length,26);
 assert.ok(catalog.body.nativeCapabilities.every(x=>x.customerExecution==='not_connected'));
 assert.equal((await handleCapabilityRequest({readAccount,body:{tenantId,id:'email.inbox.read',input:{}},mode:'run'})).status,400);
 assert.equal((await handleCapabilityRequest({readAccount,body:{tenantId:'22222222-2222-4222-8222-222222222222'},mode:'catalog'})).status,403);
 assert.equal((await handleCapabilityRequest({readAccount:async()=>({status:401}),body:{tenantId},mode:'catalog'})).status,401);
});
test('V91 HTTP routes require invitation, trusted origin and current membership',async()=>{
 const tenantId='11111111-1111-4111-8111-111111111111',userId='22222222-2222-4222-8222-222222222222';
 let revoked=false;
 await withServer({env:customerEnv,upstream:async(url,{headers})=>{
  const u=new URL(url);
  if(u.pathname==='/auth/v1/settings')return Response.json(inviteOnly);
  if(headers.Authorization!=='Bearer mock.pilot.token')return Response.json({}, {status:401});
  if(u.pathname==='/auth/v1/user')return Response.json({id:userId,email_confirmed_at:'2026-12-14',is_anonymous:false});
  assert.equal(u.pathname,'/rest/v1/customer_memberships');
  return Response.json(revoked?[]:[{tenant_id:tenantId,role:'member'}]);
 }},async base=>{
  const post=(path,body,headers={})=>fetch(base+path,{method:'POST',headers:{Origin:origin,Authorization:'Bearer mock.pilot.token','Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  assert.equal((await post('/account/capabilities',{tenantId},{Origin:'https://foreign.example'})).status,403);
  assert.equal((await post('/account/capabilities',{tenantId},{Authorization:'Bearer wrong.pilot.token'})).status,401);
  const c=await post('/account/capabilities',{tenantId});assert.equal(c.status,200);assert.equal((await c.json()).nativeCapabilities.length,26);
  const r=await post('/account/tools/run',{tenantId,id:'logistics.ramp.analysis',input:{planned:480,arrival:500,start:520,end:555}});assert.equal(r.status,200);assert.equal((await r.json()).output.waitMinutes,20);
  assert.equal((await post('/account/tools/run',{tenantId,id:'product.offer_draft.generate',input:{}})).status,400);
  revoked=true;assert.equal((await post('/account/capabilities',{tenantId})).status,403);
 });
});

import './customer-shopify-read.test.mjs';

import '../customer/v93-agent-receipts.test.mjs';

import './customer-product-factory.test.mjs';

import './customer-product-handoff.test.mjs';

// V107: native order exchange and local product tools share a portal, not execution permissions.
test('V107 native capability catalog honors tenant grant; generic tool run cannot invoke native exchange',async()=>{
 const tenantId='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';let calls=0;
 const readAccount=async()=>({status:200,body:{memberships:[{tenantId,role:'owner'}]}});
 const grant={tenantId,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only'};
 const resolveNativeCapability=async(t,id)=>{calls++;assert.equal(t,tenantId);assert.equal(id,grant.capabilityId);return grant};
 const config={readAccount,nativeDraftAvailable:true,resolveNativeCapability};
 const catalog=await handleCapabilityRequest({...config,mode:'catalog',body:{tenantId}});
 assert.equal(catalog.body.nativeDraftChannel.status,'native_order_pilot');assert.equal(catalog.body.nativeCapabilities.find(c=>c.id===grant.capabilityId).customerExecution,'native_order_pilot');
 assert.equal(catalog.body.externalExecution,false);assert.equal(calls,1);
 assert.equal((await handleCapabilityRequest({...config,mode:'catalog',body:{tenantId:other}})).status,403);assert.equal(calls,1);
 assert.equal((await handleCapabilityRequest({...config,mode:'run',body:{tenantId,id:grant.capabilityId,input:{}}})).status,400);assert.equal(calls,1);
 const stale=await handleCapabilityRequest({...config,resolveNativeCapability:async()=>({...grant,evidenceFresh:false}),mode:'catalog',body:{tenantId}});assert.equal(stale.body.nativeDraftChannel.status,'native_grant_required');
 const disabled=await handleCapabilityRequest({...config,nativeDraftAvailable:false,mode:'catalog',body:{tenantId}});assert.equal(disabled.body.nativeDraftChannel.status,'not_connected');assert.equal(calls,1);
});

import '../customer/product-registry.test.mjs';

import '../customer/product-runtime.test.mjs';
test('#694 /health attests only a full Render commit SHA',async()=>{
 const sha='27c5d6011769fd41e2857884bf4a72bbca4fc9bd';
 const health=async env=>{let h;await withServer({env,upstream:()=>{throw Error('must not call')}},async base=>{h=await (await fetch(base+'/health')).json()});return h};
 assert.equal((await health({RENDER_GIT_COMMIT:sha})).commit,sha);
 for(const bad of [undefined,'','abc',sha.toUpperCase(),sha+'0','<script>']) assert.equal((await health(bad===undefined?{}:{RENDER_GIT_COMMIT:bad})).commit,null);
});

import {nativeV2RuntimeConfig,makeNativeV2GatewayService} from '../customer/jarvis-v2-gateway-runtime.mjs';
const v2Env={...customerEnv,CUSTOMER_JARVIS_NATIVE_PROTOCOL:'v2',CUSTOMER_JARVIS_V2_ENABLED:'true',CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_V2_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_V2_DB_SSL_ENFORCEMENT_CONFIRMED:'true',CUSTOMER_JARVIS_V2_BINDING_REPO_VERIFIED:'true',CUSTOMER_JARVIS_V2_HTML_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_V2_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_V2_CORE_COMMIT:'a'.repeat(40),CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET:'b'.repeat(64),CUSTOMER_JARVIS_V2_DB_HOST:'db.nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_JARVIS_V2_DB_PASSWORD:'fixture-password-not-a-real-credential-123',CUSTOMER_JARVIS_V2_DB_CA:'-----BEGIN CERTIFICATE----- synthetic-only'};
test('V2 config requires distinct flags, destination/channel, role, TLS and credentials; default off',()=>{
 const c=nativeV2RuntimeConfig(v2Env);assert.equal(c.connection.user,'customer_jarvis_v2_login');assert.equal(c.connection.ssl.rejectUnauthorized,true);assert.equal(c.commit,v2Env.CUSTOMER_JARVIS_V2_CORE_COMMIT);
 for(const patch of [{CUSTOMER_JARVIS_NATIVE_PROTOCOL:undefined},{CUSTOMER_JARVIS_V2_ENABLED:'false'},{CUSTOMER_JARVIS_V2_BINDING_REPO_VERIFIED:'false'},{CUSTOMER_JARVIS_V2_HTML_STORAGE_VERIFIED:undefined},{CUSTOMER_JARVIS_V2_CORE_PROJECT_REF:'nflwfylmyhyxsdozkkwy'},{CUSTOMER_JARVIS_V2_DB_HOST:'db.auhccyenplvtcxxjicjg.supabase.co'},{CUSTOMER_JARVIS_V2_DB_CA:'wrong'},{CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:v2Env.CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET},{CUSTOMER_JARVIS_DB_PASSWORD:v2Env.CUSTOMER_JARVIS_V2_DB_PASSWORD},{CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET:undefined,CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'a'.repeat(64)}])assert.equal(nativeV2RuntimeConfig({...v2Env,...patch}),null);
 const svc=makeNativeV2GatewayService({env:v2Env,runtime:{available:true,protocol:2,commit:c.commit,nativeQuery:()=>assert.fail('forged runtime'),resolveNativeCapability:()=>null},bindingRepo:{kind:'private_verified_binding',available:true,loadStoredBinding:()=>null},artifactRepo:{kind:'private_html_artifact',available:true,put(){},get(){}} ,upstream:()=>assert.fail('no network')});
 assert.equal(svc.available,false);
});
test('explicit V2 or unknown protocol without verified runtime never falls back to V1 even with V1 flags',async()=>{
 for(const protocol of ['v2','unknown']){
  let probes=0;
  await withServer({env:{...v2Env,CUSTOMER_JARVIS_NATIVE_PROTOCOL:protocol,CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_NATIVE_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'c'.repeat(64)},nativeQuery:()=>assert.fail('V1 query fallback'),resolveNativeCapability:()=>assert.fail('V1 capability fallback'),upstream:async url=>{probes++;assert.equal(url,customerEnv.CUSTOMER_SUPABASE_URL+'/auth/v1/settings');return Response.json(inviteOnly)}},async base=>{
   const config=await fetch(base+'/account/config',{headers:{Origin:origin}});assert.equal(config.status,200);assert.equal((await config.json()).nativeJarvis,false);
   for(const path of ['/account/native-jarvis/history','/account/native-jarvis/exchange'])assert.equal((await fetch(base+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'})).status,503);
   assert.equal((await fetch(base+'/account/studio/render',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:'{}'})).status,404);
  });
  assert.equal(probes,1);
 }
});
