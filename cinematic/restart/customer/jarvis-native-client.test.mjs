import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {makeNativeJarvisClient} from './jarvis-native-client.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',approvalId='44444444-4444-4444-8444-444444444444',requestId='55555555-5555-4555-8555-555555555555';
const secret='01'.repeat(32),env={CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:'abcdefghijklmnopqrst',CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:secret};
const capabilityId='landing_page.draft.generate',order={id,tenantId:a,goal:'Wareneingang',capabilityId,mode:'draft_only'},approval={id:approvalId,userId:b,tenantId:a,orderId:id,goal:order.goal,capabilityId,mode:'draft_only',approved:true,expiresAt:60000},capability={capabilityId,tenantId:a,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'};
const args={order,approval,capability,input:{topic:'Wareneingang'}};
const sign=(direction,raw)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v1:'+direction+'\n'+raw).digest('hex');
const question={status:'needs_input',tenantId:a,orderId:id,approvalId,questions:[{field:'audience',text:'Wer ist die Zielgruppe?'}]};
const payload={payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',offer_ref:null,claims_verified:false,legal:{order_on_page:false,imprint_url:null,privacy_url:null,withdrawal_url:null}};
const draft={status:'draft_ready',tenantId:a,orderId:id,approvalId,reviewRequired:true,productionReady:false,payload};
const make=(outcome=question,patch={})=>makeNativeJarvisClient({env,now:()=>1000,makeId:()=>requestId,upstream:async(url,o)=>{
 assert.equal(url,'https://abcdefghijklmnopqrst.supabase.co/functions/v1/customer-jarvis-draft');
 assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers['x-mos-customer-signature'],sign('request',o.body));
 const v=JSON.parse(o.body);assert.deepEqual(v.input,args.input);assert.equal(v.authority.tenantId,a);
 const raw=JSON.stringify({version:1,requestId,issuedAt:1000,outcome,...patch.envelope});
 return new Response(raw,{headers:{'Content-Type':'application/json','x-mos-customer-signature':patch.signature??sign('response',raw)}});
 }});
test('native customer exchange verifies signed question and draft responses without an owner bearer',async()=>{
 assert.deepEqual(await make().exchange(args),{...question,requestId});
 assert.deepEqual(await make(draft).exchange(args),{...draft,requestId});
});
test('native channel fails closed for invalid config, stale capability or unapproved order',async()=>{
 for(const patch of [{CUSTOMER_JARVIS_NATIVE_ENABLED:'false'},{CUSTOMER_JARVIS_CORE_PROJECT_REF:'nflwfylmyhyxsdozkkwy'},{CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:'bad'}]){
  const m=makeNativeJarvisClient({env:{...env,...patch},upstream:()=>assert.fail('network called')});
  assert.equal(m.available,false);await assert.rejects(m.exchange(args));
 }
 const m=makeNativeJarvisClient({env,now:()=>1000,upstream:()=>assert.fail('network called')});
 await assert.rejects(m.exchange({...args,capability:{...capability,evidenceFresh:false}}));
 await assert.rejects(m.exchange({...args,approval:{...approval,approved:false}}));
});
test('rejects forged, foreign, stale or effect-like result',async()=>{
 for(const m of [make(question,{signature:'00'.repeat(32)}),make(question,{envelope:{requestId:b}}),make({...question,tenantId:b}),make({...draft,productionReady:true}),make({...draft,payload:{...payload,offer_ref:{}}}),make({...draft,payload:{...payload,legal:{...payload.legal,imprint_url:'https://owner.invalid'}}}),make({...question,questions:[{field:'ownerToken',text:'secret'}]})])await assert.rejects(m.exchange(args));
});
