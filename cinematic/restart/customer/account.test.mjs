import test from 'node:test';
import assert from 'node:assert/strict';
import {makeClient,validateConfig} from './account.mjs';
const config={available:true,url:'https://nflwfylmyhyxsdozkkwy.supabase.co',key:'sb_publishable_fake_key_for_test'};
const id='66666666-6666-4666-8666-666666666666',tenant='77777777-7777-4777-8777-777777777777';
const user={id,email:'test@example.com',is_anonymous:false,email_confirmed_at:'2026-12-01'};
const reply=value=>new Response(JSON.stringify(value),{status:200});
test('rejects disabled, owner, untrusted host and secret key configs',()=>{
 assert.equal(validateConfig(config),true);
 for(const c of [{...config,available:false},{...config,url:'https://auhccyenplvtcxxjicjg.supabase.co'},{...config,url:'https://example.com'},{...config,key:'sb_secret_not_public'}])assert.throws(()=>makeClient(c));
});
test('OTP never creates a user; session requires membership endpoint',async()=>{
 const calls=[];const client=makeClient(config,async(url,options)=>{calls.push({url,options});if(url.endsWith('/otp'))return reply({});if(url.endsWith('/verify'))return reply({user,access_token:'test.jwt.token',refresh_token:'never retained',expires_in:900});if(url.endsWith('/account/me'))return reply({userId:id,memberships:[{tenantId:tenant,role:'member'}]});return reply({})});
 await client.send('test@example.com');const session=await client.verify('test@example.com','123456');assert.deepEqual(session,{token:'test.jwt.token',expires:900,userId:id});
 assert.equal((await client.me(session.token,id))[0].role,'member');await client.logout(session.token);
 assert.deepEqual(JSON.parse(calls[0].options.body),{email:'test@example.com',create_user:false});
 assert.deepEqual(JSON.parse(calls[1].options.body),{email:'test@example.com',token:'123456',type:'email'});
 assert.equal(calls[2].options.headers.Authorization,'Bearer test.jwt.token');assert.ok(calls[2].url.endsWith('/account/me'));
 assert.ok(calls[3].url.endsWith('/logout?scope=local'));assert.ok(calls.every(c=>c.options.redirect==='error'&&c.options.credentials==='omit'));
});
test('denies empty membership or expired response',async()=>{
 const client=makeClient(config,async()=>reply({memberships:[],access_token:'x',expires_in:0}));
 await assert.rejects(client.me('x'));await assert.rejects(client.verify('test@example.com','123456'));
});

test('only the dedicated customer project can receive login material',()=>{
 assert.equal(validateConfig({...config,url:'https://abcdefghijklmnopqrst.supabase.co'}),false);
});
test('a pasted provider link is exchanged only at the fixed API and never followed',async()=>{
 const hash='a'.repeat(56);
 const calls=[];
 const client=makeClient(config,async(url,o)=>{
  calls.push([url,JSON.parse(o.body)]);
  return reply({user,access_token:'test.jwt.token',expires_in:5000});
 });
 const link=config.url+'/auth/v1/verify?token='+hash+'&type=magiclink&redirect_to=https%3A%2F%2Fexample.invalid%2F';
 assert.equal((await client.verify(user.email,link)).expires,3600);
 assert.deepEqual(calls,[[config.url+'/auth/v1/verify',{token_hash:hash,type:'email'}]]);
 for(const bad of [link.replace('magiclink','recovery'),link.replace('https://','http://'),link+'#access_token=bad',
   link+'&token='+hash,link+'&type=signup',link.replace('.co/','.co.evil.test/'),link.replace('/verify','/other'),
   link.replace(hash,'short'),link.replace(config.url,'https://abcdefghijklmnopqrst.supabase.co'),'11111','12 3456','']){
  await assert.rejects(client.verify(user.email,bad));
 }
 assert.equal(calls.length,1);
});
test('an email mismatch ends the new session before the membership lookup',async()=>{
 const calls=[];
 const client=makeClient(config,async(url,o)=>{
   calls.push(url);return reply({user,access_token:'test.jwt.token',expires_in:1000});
 });
 await assert.rejects(client.verify('different@example.com','12345678'));
 assert.equal(calls.length,2);
 assert.ok(calls[1].endsWith('/logout?scope=local'));
});
test('rate limit and bad membership messages are safe for display',async()=>{
 const limited=makeClient(config,async()=>new Response('private failure',{status:429}));
 await assert.rejects(limited.send(user.email),/Versandlimit/);
 for(const invalid of [{userId:tenant,memberships:[{role:'member',tenantId:tenant}]},
  {userId:id,memberships:[{role:'unknown',tenantId:tenant}]},
  {userId:id,memberships:[{role:'member',tenantId:tenant},{role:'member',tenantId:tenant}]}]){
   await assert.rejects(makeClient(config,async()=>reply(invalid)).me('test.jwt.token',id));
 }
});
