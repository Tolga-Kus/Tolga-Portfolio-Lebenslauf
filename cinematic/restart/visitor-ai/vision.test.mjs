import test from 'node:test';import assert from 'node:assert/strict';import {validateImage,scaledSize,maxImageBytes} from './vision.mjs';import {visionInput,makeGateway} from './gateway.mjs';
test('validates input and bounded raster',()=>{assert.equal(validateImage({type:'image/png',size:10}),'image/png');assert.throws(()=>validateImage({type:'image/svg+xml',size:10}));assert.throws(()=>validateImage({type:'image/png',size:maxImageBytes+1}));assert.deepEqual(scaledSize(3200,1600),{width:1600,height:800});assert.throws(()=>scaledSize(100000,100000))});
test('online payload disallows remote URLs and validates data',()=>{assert.throws(()=>visionInput({question:'test',image:'https://example.org/a.jpg'}));assert.throws(()=>visionInput({question:'test',image:'data:image/jpeg;base64,AAAA'}));const image='data:image/jpeg;base64,'+Buffer.from([255,216,255,1,255,217]).toString('base64');assert.equal(visionInput({question:'test',image})[0].content[1].type,'input_image')});
test('vision is separately disabled, shares request cap',async()=>{let calls=0;const s=makeGateway({env:{JARVIS_CLOUD_ENABLED:'true',JARVIS_PROVIDER_KEY:'mock',JARVIS_MODEL:'mock',JARVIS_REQUEST_CAP:'1',JARVIS_BETA_CODE:'test-beta-code-not-a-real-secret-123456',JARVIS_PROVIDER_HARD_LIMIT_CONFIRMED:'true'},upstream:async()=>{calls++;throw Error('must not call')}});await new Promise(r=>s.listen(0,'127.0.0.1',r));try{const base='http://127.0.0.1:'+s.address().port;assert.equal((await (await fetch(base+'/health')).json()).vision,false);const r=await fetch(base+'/vision',{method:'POST',headers:{Origin:'https://maschine-os-portfolio-preview.onrender.com','Content-Type':'application/json'},body:'{}'});assert.equal(r.status,503);assert.equal(calls,0)}finally{await new Promise(r=>s.close(r))}});

import {mountCloud} from './cloud.mjs';
import {mountVision} from './vision.mjs';

const element=()=>({value:'',checked:false,disabled:false,dataset:{},files:[],children:[],textContent:'',append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},get lastChild(){return this.children.at(-1)},scrollIntoView(){},removeAttribute(){}});
function fixture(){
 const map=new Map(),events=[];
 const root={querySelector(key){if(!map.has(key))map.set(key,element());return map.get(key)},dispatchEvent(e){events.push(e)}};
 return {root,events,get:key=>root.querySelector(key)};
}
function pendingFetch(t){
 const calls=[];
 t.mock.method(globalThis,'fetch',(url,options)=>new Promise(resolve=>calls.push({url,options,resolve(body,status=200){resolve({ok:status<300,status,json:async()=>body})}})));
 return calls;
}
const codeA='a'.repeat(32),codeB='b'.repeat(32);
const submit={preventDefault(){}};

test('cloud: changing beta invalidates deferred checks and clears prior account context',async t=>{
 globalThis.document={createElement:()=>element()};t.after(()=>delete globalThis.document);
 const calls=pendingFetch(t),{root,get,events}=fixture();
 const cloud=mountCloud(root,new URL('https://example.test/'));
 const code=get('#cloud-beta'),consent=get('#cloud-consent'),check=get('#cloud-check'),send=get('#cloud-send'),form=get('#cloud-form'),q=get('#cloud-question'),log=get('#cloud-log');
 function enter(value){code.value=value;code.oninput()}
 enter(codeA);const old=check.onclick();
 enter(codeB);assert.equal(calls[0].options.signal.aborted,true);
 assert.equal(consent.checked,false);assert.equal(send.disabled,true);
 const next=check.onclick();calls[0].resolve({available:true});await old;
 assert.equal(send.disabled,true);assert.match(get('#cloud-status').textContent,/wird geprüft/);
 calls[1].resolve({available:true});await next;
 assert.equal(send.disabled,true);consent.checked=true;consent.onchange();assert.equal(send.disabled,false);
 q.value='B-only';const sent=form.onsubmit(submit);
 assert.equal(calls[2].options.headers['X-Jarvis-Beta'],codeB);
 calls[2].resolve({text:'B-answer'});await sent;assert.equal(cloud.snapshot().length,2);
 q.value='Pending B';const pending=form.onsubmit(submit);enter(codeA);
 assert.equal(calls[3].options.signal.aborted,true);
 assert.equal(log.children.length,0);assert.equal(cloud.snapshot().length,0);
 const checked=check.onclick();calls[3].resolve({text:'STALE'});await pending;
 assert.equal(log.children.length,0);
 assert.equal(events.filter(x=>x.type==='mos-answer').length,1);
 calls[4].resolve({available:true});await checked;
 consent.checked=true;consent.onchange();q.value='A-only';const fresh=form.onsubmit(submit);
 assert.deepEqual(JSON.parse(calls[5].options.body).messages,[{role:'user',content:'A-only'}]);
 calls[5].resolve({text:'A-answer'});await fresh;
 assert.equal(cloud.snapshot().length,2);
});
test('vision: changing beta aborts deferred check, invalidates consent and ignores stale response',async t=>{
 const calls=pendingFetch(t),{root,get}=fixture();
 mountVision(root);
 const code=get('#vision-beta'),check=get('#vision-check'),consent=get('#vision-consent');
 function enter(value){code.value=value;code.oninput()}
 enter(codeA);consent.checked=true;const first=check.onclick();
 enter(codeB);assert.equal(calls[0].options.signal.aborted,true);assert.equal(consent.checked,false);
 const second=check.onclick();calls[0].resolve({vision:true});await first;
 assert.match(get('#vision-status').textContent,/wird geprüft/);
 calls[1].resolve({vision:true});await second;
 assert.match(get('#vision-status').textContent,/verfügbar/);
});
