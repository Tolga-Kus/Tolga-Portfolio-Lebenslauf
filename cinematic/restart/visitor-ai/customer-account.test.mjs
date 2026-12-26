import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAccountReader,accountConfig} from './customer-account.mjs';
const env={CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:'https://nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_mock_key_for_test'};
const user='11111111-1111-4111-8111-111111111111',tenant='22222222-2222-4222-8222-222222222222',header='Bearer abc.def.ghi';
const json=(value,status=200)=>new Response(JSON.stringify(value),{status});
test('disabled by default, rejects secret keys and arbitrary destinations',async()=>{
 assert.equal(accountConfig({...env,CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_secret_mock_secret'}),null);
 assert.equal(accountConfig({...env,CUSTOMER_SUPABASE_URL:'https://example.com'}),null);
 assert.equal(accountConfig({...env,CUSTOMER_SUPABASE_URL:'https://abcdefghijklmnopqrst.supabase.co'}),null);
 assert.equal(accountConfig({...env,CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'false'}),null);
 assert.equal(accountConfig({...env,CUSTOMER_SUPABASE_URL:'https://auhccyenplvtcxxjicjg.supabase.co'}),null);
 assert.equal((await makeAccountReader({env:{},upstream:()=>assert.fail('network')})(header)).status,503);
 assert.equal((await makeAccountReader({env,upstream:()=>assert.fail('network')})('wrong')).status,401);
});
test('validates provider identity and uses same user token for row-level membership lookup',async()=>{
 let calls=0;
 const read=makeAccountReader({env,upstream:async(url,options)=>{
  calls++;assert.equal(options.headers.Authorization,header);assert.equal(options.redirect,'error');
  if(calls===1){assert.equal(url,env.CUSTOMER_SUPABASE_URL+'/auth/v1/user');return json({id:user,email_confirmed_at:'2026-12-01',is_anonymous:false,user_metadata:{role:'owner'}})}
  const u=new URL(url);assert.equal(u.searchParams.get('user_id'),'eq.'+user);assert.equal(u.searchParams.get('active'),'eq.true');
  return json([{tenant_id:tenant,role:'member'}]);
 }});
 assert.deepEqual(await read(header),{status:200,body:{userId:user,memberships:[{tenantId:tenant,role:'member'}]}});assert.equal(calls,2);
});
test('denies invalid tokens, anonymous identities and missing memberships',async()=>{
 assert.equal((await makeAccountReader({env,upstream:async()=>json({},401)})(header)).status,401);
 assert.equal((await makeAccountReader({env,upstream:async()=>json({id:user,is_anonymous:true,email_confirmed_at:'x'})})(header)).status,403);
 const read=makeAccountReader({env,upstream:async url=>url.endsWith('/user')?json({id:user,email_confirmed_at:'x',is_anonymous:false}):json([])});
 assert.equal((await read(header)).status,403);
});
test('rejects invalid roles and upstream errors without revealing provider detail',async()=>{
 const read=makeAccountReader({env,upstream:async url=>url.endsWith('/user')?json({id:user,email_confirmed_at:'x',is_anonymous:false}):json([{tenant_id:tenant,role:'admin'}])});
 assert.equal((await read(header)).status,503);
 assert.equal((await makeAccountReader({env,upstream:async()=>{throw Error('private upstream detail')}})(header)).status,503);
});
