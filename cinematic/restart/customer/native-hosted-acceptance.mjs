// V101: live pilot acceptance. Default mode is read-only config preflight.
// Run --live-pilot only with two invited synthetic accounts and a qualified A grant.
// The resulting test order and native receipts deliberately remain for audit.
import assert from 'node:assert/strict';
import {createInterface} from 'node:readline/promises';
import {Writable} from 'node:stream';
import {randomUUID} from 'node:crypto';
import {makeClient} from './account.mjs';
import {makeAgentQueueClient,nextSlot} from './agent-queue.mjs';
import {makeNativeUiClient} from './native-jarvis-ui.mjs';
import {prepareNativeWebsite} from './native-website-handoff.mjs';
import {importProject,generatePage} from '../programs/website-builder.mjs';
const origin='https://maschine-os-portfolio-preview.onrender.com',gateway='https://maschine-os-jarvis-api.onrender.com',project='https://nflwfylmyhyxsdozkkwy.supabase.co';
const tenants=['71000000-0000-4000-8000-000000000001','71000000-0000-4000-8000-000000000002'];
const args=process.argv.slice(2);
if(args.length>1||args.length===1&&args[0]!=='--live-pilot')throw Error('Use no arguments for read-only preflight, or --live-pilot.');
const transport=(url,options={})=>{
 const u=new URL(url);
 if(![gateway,project].includes(u.origin))throw Error('Unexpected origin');
 return fetch(url,{...options,headers:{...options.headers,...(u.origin===gateway?{Origin:origin}:{})},redirect:'error',cache:'no-store',signal:options.signal??AbortSignal.timeout(60000)});
};
let passed=0;
const check=(condition,label)=>{assert.ok(condition,label);passed++;console.log('PASS '+label)};
async function nativeResponse(path,token,body){
 return transport(gateway+'/account/native-jarvis/'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
}
let phase='config';
const sessions=[];let rl,client;
try{
 const response=await transport(gateway+'/account/config');
 check(response.ok,'Deployed account config reachable');
 const config=await response.json();
 check(config.url===project&&config.available===true,'Dedicated customer project');
 console.log('Feature gates: orders='+String(config.agentQueue===true)+' native='+String(config.nativeJarvis===true));
 if(!args.length){
  console.log('READ-ONLY PREFLIGHT: no login, write, native request or external action. Readiness is not a production proof.');
 }else{
  phase='gates';
  check(config.agentQueue===true&&config.nativeJarvis===true,'Native pilot gates enabled');
  check(config.model!==true&&config.localWorker!==true,'Unrelated model and local worker remain disabled for pilot');
  const emails=[process.env.PILOT_EMAIL_A,process.env.PILOT_EMAIL_B];
  check(process.stdin.isTTY&&emails.every(e=>typeof e==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))&&emails[0].toLowerCase()!==emails[1].toLowerCase(),'Two distinct invited test identities and interactive terminal');
  client=makeClient(config,transport);
  const queue=makeAgentQueueClient(config,transport),native=makeNativeUiClient(config,transport);
  rl=createInterface({input:process.stdin,output:new Writable({write(_chunk,_encoding,done){done()}}),terminal:true,historySize:0});
  for(let i=0;i<2;i++){
   phase='login '+(i?'B':'A');
   process.stdout.write('Enter an already received email code or link for pilot '+(i?'B':'A')+' (hidden) > ');
   const proof=await rl.question('');console.log();
   const session=await client.verify(emails[i],proof);sessions.push(session);
   const memberships=await client.me(session.token,session.userId);
   check(memberships.length===1&&memberships[0].tenantId===tenants[i]&&memberships[0].role==='member','Verified isolated pilot '+(i?'B':'A'));
  }
  check(sessions[0].userId!==sessions[1].userId,'Distinct user identities');
  phase='create synthetic order';
  const [a,b]=sessions;
  const goal='V101 TEST '+randomUUID()+' – Digitale Wareneingangsprüfung';
  const before=await queue.list(a.token,tenants[0]);
  const rows=await queue.create(a.token,tenants[0],nextSlot(before),'marketing',goal);
  const order=rows[0];check(order.goal===goal&&order.created_by===a.userId&&order.tenant_id===tenants[0],'Real persisted synthetic order');
  const target={tenantId:tenants[0],orderId:order.id};
  check(!(await queue.list(b.token,tenants[1])).some(x=>x.id===order.id),'Foreign order absent in B');
  check((await nativeResponse('history',b.token,target)).status===403,'Foreign native history denied');
  check((await nativeResponse('exchange',b.token,{...target,approved:true,input:{topic:'Unzulässiger Fremdauftrag'}})).status===403,'Foreign native exchange denied');
  check((await nativeResponse('exchange',a.token,{...target,approved:false,input:{topic:'Test'}})).status===400,'Missing explicit approval denied');
  phase='native questions';
  const initial={topic:'Digitale Wareneingangsprüfung'};
  const q=await native.exchange(a.token,tenants[0],order.id,initial);
  check(q.status==='needs_input'&&q.questions.some(x=>x.field==='audience')&&q.questions.some(x=>x.field==='offer'),'Native Core returned specific missing-data questions');
  const first=await native.history(a.token,tenants[0],order.id);
  check(first.length===1&&first[0].outcome.requestId===q.requestId,'Question receipt persisted');
  phase='native answer';
  const input={...initial,audience:'Lagerleiter in mittelständischen Betrieben',problem:'Papierprotokolle sind schwer auffindbar.',solution:'Digitale Checklisten bündeln Prüfstatus und Abweichungen.',offer:'Fiktiver Pilot zur digitalen Erfassung von Wareneingangsprüfungen.',benefits:['Einheitliche Prüfcheckliste','Nachvollziehbare Abweichungen','Übersicht über offene Prüffälle'],steps:['Prüffall anlegen','Checkliste abarbeiten','Ergebnis dokumentieren'],pageGoal:'lead',businessType:'b2b'};
  const result=await native.exchange(a.token,tenants[0],order.id,input);
  check(result.status==='draft_ready'&&result.reviewRequired===true&&result.productionReady===false,'Native draft returned for review only');
  const p=result.payload;
  check(p.topic_title===input.topic&&p.target_audience===input.audience&&p.offer_text===input.offer&&p.offer_ref===null&&p.claims_verified===false&&JSON.stringify(p.benefits)===JSON.stringify(input.benefits),'Draft uses only verified customer-supplied content');
  const history=await makeNativeUiClient(config,transport).history(a.token,tenants[0],order.id);
  check(history.length===2&&history[0].outcome.requestId===result.requestId&&history[1].outcome.requestId===q.requestId,'Persistent complete history after client recreation');
  check((await nativeResponse('exchange',a.token,{...target,approved:true,input})).status===409,'Completed order cannot execute again');
  check((await nativeResponse('history',b.token,target)).status===403,'Foreign result denied');
  phase='website artifact';
  // Use only the persisted, correlated response, not a local replacement for the Core.
  const website=prepareNativeWebsite(history[0].outcome,{tenantId:tenants[0],orderId:order.id,brand:'Fiktiver Pilotbetrieb',layout:'funnel',theme:'midnight'});
  const project=importProject(website.project);
  check(website.published===false&&website.reviewRequired===true&&project.headline===p.hero.headline&&project.offer===input.offer,'Persisted native result yields an editable website project');
  check(website.html===generatePage(project)&&!/<script|<form/i.test(website.html),'Same renderer produces a bounded offline HTML draft');
  check(!website.project.includes(order.id)&&!website.html.includes(order.id),'No order identifier embedded in website files');
  phase='revocation';
  await client.logout(a.token);a.loggedOut=true;
  const revoked=await nativeResponse('history',a.token,target);
  check([401,403].includes(revoked.status),'Signed-out session cannot read result');
  console.log('LIVE NATIVE PILOT PASS: '+passed+' checks. Synthetic order and receipts retained for audit. No publication or paid model call.');
 }
}catch{
 console.error('STOP at '+phase+'. No automatic retry. Check server status; synthetic records may have been retained.');
 process.exitCode=1;
}finally{
 for(const s of sessions)if(!s.loggedOut)try{await client.logout(s.token)}catch{console.error('Session logout not confirmed.');process.exitCode=1}
 rl?.close();
}
