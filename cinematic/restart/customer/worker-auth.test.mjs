import test from 'node:test';
import assert from 'node:assert/strict';
import {makeWorkerAuthenticator} from './worker-auth.mjs';
const url='https://nflwfylmyhyxsdozkkwy.supabase.co';
const user='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222',tenant='33333333-3333-4333-8333-333333333333';
const now=()=>1700000000000;
const env={CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:url,CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fake_worker_test',CUSTOMER_WORKER_LOCAL_ENABLED:'true'};
const claims={iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:user,session_id:session,exp:1700000600};
const header=v=>'Bearer e30.'+Buffer.from(JSON.stringify(v)).toString('base64url')+'.fixture';
const accepted=header(claims);
const settings={disable_signup:true,mailer_autoconfirm:false,external:{email:true,anonymous_users:false}};
test('worker auth requires pinned configuration and local feature flag',async()=>{
 for(const patch of [{CUSTOMER_WORKER_LOCAL_ENABLED:'false'},{CUSTOMER_SUPABASE_URL:'https://wrong.invalid'},{CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'false'}]){
  const verify=makeWorkerAuthenticator({env:{...env,...patch},now,upstream:()=>assert.fail('network called')});
  assert.equal(await verify(accepted),null);
 }
});
test('claims alone never authorize; provider, identity and membership must confirm',async()=>{
 let calls=[];
 const verify=makeWorkerAuthenticator({env,now,upstream:async(target,opts)=>{
  calls.push(target);
  if(target===url+'/auth/v1/settings')return Response.json(settings);
  assert.equal(opts.headers.Authorization,accepted);
  if(target===url+'/auth/v1/user')return Response.json({id:user,email_confirmed_at:'2026-01-01',is_anonymous:false});
  assert.ok(target.startsWith(url+'/rest/v1/customer_memberships?'));
  return Response.json([{tenant_id:tenant,role:'member'}]);
 }});
 assert.deepEqual(await verify(accepted),{userId:user,sessionId:session,expiresAt:1700000600000});
 assert.equal(calls.length,3);
 for(const patch of [{iss:'https://wrong.invalid/auth/v1'},{session_id:'bad'},{role:'service_role'},{is_anonymous:true},{exp:1700000000},{aud:'anon'}])assert.equal(await verify(header({...claims,...patch})),null);
 assert.equal(calls.length,3);
});
test('invalid signature, changed user, revoked membership or open registration fail closed',async()=>{
 for(const variant of ['bad_signature','different_user','no_membership','open_signup']){
  const verify=makeWorkerAuthenticator({env,now,upstream:async target=>{
   if(target===url+'/auth/v1/settings')return Response.json({...settings,disable_signup:variant!=='open_signup'});
   if(target===url+'/auth/v1/user')return variant==='bad_signature'?new Response('',{status:401}):Response.json({id:variant==='different_user'?tenant:user,email_confirmed_at:'2026-01-01',is_anonymous:false});
   return Response.json(variant==='no_membership'?[]:[{tenant_id:tenant,role:'member'}]);
  }});
  assert.equal(await verify(accepted),null);
 }
});
