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
