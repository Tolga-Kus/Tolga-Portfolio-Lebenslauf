import test from 'node:test';
import assert from 'node:assert/strict';
import {askModel} from './model-chat.mjs';
const a='11111111-1111-4111-8111-111111111111';
test('question-only transfer requires confirmation and authenticated tenant',async()=>{
 const input={token:'test-token',tenant:a,question:'  Inventur planen? ',approved:true};
 const answer=await askModel({...input,documents:['not sent'],transport:async(url,o)=>{
  assert.equal(url,'https://maschine-os-jarvis-api.onrender.com/account/ask');assert.equal(o.headers.Authorization,'Bearer test-token');
  assert.deepEqual(JSON.parse(o.body),{tenantId:a,question:'Inventur planen?',approved:true});
  assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');
  return new Response(JSON.stringify({mode:'advice_only',text:'Entwurf'}));
 }});
 assert.equal(answer,'Entwurf');
 for(const bad of [{approved:false},{token:''},{tenant:'bad'},{question:'x'.repeat(2001)}])await assert.rejects(askModel({...input,...bad,transport:()=>assert.fail('network')}));
});
test('refuses unsuccessful and malformed provider results',async()=>{
 const input={token:'token',tenant:a,question:'Test',approved:true};
 await assert.rejects(askModel({...input,transport:async()=>new Response('{}',{status:429})}),/Testkontingent/);
 await assert.rejects(askModel({...input,transport:async()=>new Response(JSON.stringify({mode:'executed',text:'x'}))}));
});

test('specialist id is forwarded without user-defined instructions or execution tools',async()=>{
 const input={token:'token',tenant:a,question:'Test',approved:true,agent:'logistics'};
 await askModel({...input,instructions:'ignored',transport:async(url,o)=>{
  assert.deepEqual(JSON.parse(o.body),{tenantId:a,question:'Test',approved:true,agent:'logistics'});
  return new Response(JSON.stringify({mode:'advice_only',text:'Entwurf'}));
 }});
 await assert.rejects(askModel({...input,agent:'owner',transport:()=>assert.fail('network')}));
});
