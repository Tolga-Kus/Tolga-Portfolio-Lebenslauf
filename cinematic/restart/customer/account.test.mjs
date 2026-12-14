import test from 'node:test';
import assert from 'node:assert/strict';
import {makeClient,validateConfig} from './account.mjs';
const config={available:true,url:'https://abcdefghijklmnopqrst.supabase.co',key:'sb_publishable_fake_key_for_test'};
const reply=value=>new Response(JSON.stringify(value),{status:200});
test('rejects disabled, owner, untrusted host and secret key configs',()=>{
 assert.equal(validateConfig(config),true);
 for(const c of [{...config,available:false},{...config,url:'https://auhccyenplvtcxxjicjg.supabase.co'},{...config,url:'https://example.com'},{...config,key:'sb_secret_not_public'}])assert.throws(()=>makeClient(c));
});
test('OTP never creates a user; session requires membership endpoint',async()=>{
 const calls=[];const client=makeClient(config,async(url,options)=>{calls.push({url,options});if(url.endsWith('/otp'))return reply({});if(url.endsWith('/verify'))return reply({access_token:'test.jwt.token',refresh_token:'never retained',expires_in:900});if(url.endsWith('/account/me'))return reply({memberships:[{tenantId:'tenant-1',role:'member'}]});return reply({})});
 await client.send('test@example.com');const session=await client.verify('test@example.com','123456');assert.deepEqual(session,{token:'test.jwt.token',expires:900});
 assert.equal((await client.me(session.token))[0].role,'member');await client.logout(session.token);
 assert.deepEqual(JSON.parse(calls[0].options.body),{email:'test@example.com',create_user:false});
 assert.deepEqual(JSON.parse(calls[1].options.body),{email:'test@example.com',token:'123456',type:'email'});
 assert.equal(calls[2].options.headers.Authorization,'Bearer test.jwt.token');assert.ok(calls[2].url.endsWith('/account/me'));
 assert.ok(calls[3].url.endsWith('/logout?scope=local'));assert.ok(calls.every(c=>c.options.redirect==='error'&&c.options.credentials==='omit'));
});
test('denies empty membership or expired response',async()=>{
 const client=makeClient(config,async()=>reply({memberships:[],access_token:'x',expires_in:0}));
 await assert.rejects(client.me('x'));await assert.rejects(client.verify('test@example.com','123456'));
});
