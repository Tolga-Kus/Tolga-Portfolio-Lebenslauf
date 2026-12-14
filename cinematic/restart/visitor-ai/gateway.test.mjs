import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGateway,messagesFrom,lookup} from './gateway.mjs';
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
const ask=(base,headers={})=>fetch(base+'/chat',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify({messages:[{role:'user',content:'Logistik'}]})});
test('disabled by default; rejects foreign origins',async()=>{
 await withServer({env:{},upstream:()=>{throw Error('must not call')}},async base=>{
 assert.equal((await (await fetch(base+'/health')).json()).available,false);
 assert.equal((await ask(base)).status,503);
 assert.equal((await ask(base,{Origin:'https://example.org'})).status,403);
 });
});
test('mocked provider; fixed output limit and request cap',async()=>{
 let calls=0;
 await withServer({env:{JARVIS_CLOUD_ENABLED:'true',JARVIS_PROVIDER_KEY:'test-placeholder',JARVIS_MODEL:'test-model',JARVIS_REQUEST_CAP:'1'},upstream:async(url,options)=>{
 calls++;const body=JSON.parse(options.body);assert.equal(url,'https://api.openai.com/v1/responses');assert.equal(body.store,false);assert.equal(body.max_output_tokens,500);assert.equal(body.model,'test-model');assert.equal(body.tools,undefined);
 return new Response(JSON.stringify({output:[{content:[{type:'output_text',text:'Testantwort'}]}]}),{status:200});
 }},async base=>{
 const res=await ask(base);assert.equal(res.status,200);assert.equal((await res.json()).text,'Testantwort');
 assert.equal((await ask(base)).status,429);assert.equal(calls,1);
 });
});
