import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {buildPrograms} from './build.mjs';
import {prepareJournalRequest} from '../customer/jarvis-v2-request.mjs';

const NOW=Date.parse('2026-12-23T10:00:00Z');
const RID='3f2b8c1e-9d4a-4c2b-8e7f-1a2b3c4d5e6f';
let dir,load;
test.before(async()=>{dir=await mkdtemp(join(tmpdir(),'mos-handoff-'));await buildPrograms(dir);load=name=>import(pathToFileURL(join(dir,name)).href);});
test.after(async()=>{await rm(dir,{recursive:true,force:true});});

function memoryStorage({failWrites=false}={}){
 const m=new Map();
 return {getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{if(failWrites)throw Error('QuotaExceededError');m.set(k,String(v));},removeItem:k=>m.delete(k),raw:m};
}

test('builds a frozen draft-only envelope bound to the program capability',async()=>{
 const h=await load('mos-handoff.mjs');
 const r=await h.buildHandoffRequest({program:'crm',goal:'  Nachfass-Entwürfe  ',input:{b:1,a:[true,null,'x']},now:NOW,requestId:RID.toUpperCase()});
 assert.equal(r.capabilityId,'outreach.draft.generate');
 assert.equal(r.mode,'draft_only');assert.equal(r.effect,'none');assert.equal(r.goal,'Nachfass-Entwürfe');
 assert.equal(r.requestId,RID);assert.equal(r.issuedAt,'2026-12-23T10:00:00.000Z');
 assert.match(r.integrity,/^sha256:[a-f0-9]{64}$/);
 assert.ok(Object.isFrozen(r));
 // hash is independent of property order
 const r2=await h.buildHandoffRequest({program:'crm',goal:'Nachfass-Entwürfe',input:{a:[true,null,'x'],b:1},now:NOW,requestId:RID});
 assert.equal(r2.integrity,r.integrity);
 assert.equal(await h.verifyHandoffRequest(JSON.parse(JSON.stringify(r))),true);
});

test('every program maps to a tenant draft capability of the server allowlist',async()=>{
 const h=await load('mos-handoff.mjs');
 const contract=await readFile(new URL('../customer/jarvis-bridge-contract.mjs',import.meta.url),'utf8');
 for(const cap of Object.values(h.PROGRAM_CAPABILITIES))assert.ok(contract.includes("'"+cap+"'")||cap==='budget.plan.save',cap);
 assert.deepEqual(Object.keys(h.PROGRAM_CAPABILITIES).sort(),['automation-studio','controlling','crm','logistics-workbench','ramp-register','sections-studio','website-builder']);
});

test('rejects invalid input (negative cases)',async()=>{
 const h=await load('mos-handoff.mjs');
 const ok={program:'crm',goal:'Ziel',input:{a:1},now:NOW,requestId:RID};
 const bad=[
  {program:'shell'},{program:'__proto__'},{goal:''},{goal:'   '},{goal:'<script>x</script>'},{goal:'x'.repeat(1501)},
  {now:0},{now:1.5},{requestId:'not-a-uuid'},{input:null},{input:[1]},{input:{f:()=>1}},{input:{n:NaN}},{input:{n:Infinity}},
  {input:{'bad key':1}},{input:{d:new Date()}},{input:{t:'a\u0000b'}},
  {input:{a:{b:{c:{d:{e:{f:{g:{h:{i:{j:1}}}}}}}}}}},{input:{big:'x'.repeat(4001)}},{input:{list:Array.from({length:301},()=>1)}},
  {input:{many:Array.from({length:20},()=>'y'.repeat(1000))}}
 ];
 for(const patch of bad)await assert.rejects(h.buildHandoffRequest({...ok,...patch}),/Übergabe abgelehnt/,JSON.stringify(Object.keys(patch)));
});

test('verify detects tampering and non-draft envelopes',async()=>{
 const h=await load('mos-handoff.mjs');
 const r=JSON.parse(JSON.stringify(await h.buildHandoffRequest({program:'ramp-register',goal:'Workflow',input:{count:3},now:NOW,requestId:RID})));
 const cases=[
  {...r,goal:'Workflow geändert'},{...r,input:{count:4}},{...r,integrity:'sha256:'+'0'.repeat(64)},
  {...r,capabilityId:'landing_page.draft.generate'},{...r,program:'website-builder'},{...r,mode:'execute'},{...r,effect:'send'},
  {...r,version:1},{...r,extra:true},(({integrity,...x})=>x)(r),{...r,issuedAt:'gestern'},null,[],'text'
 ];
 for(const c of cases)await assert.rejects(h.verifyHandoffRequest(c),/Übergabe abgelehnt/);
});

test('status is honest: never sent, operator approval required when gateway off',async()=>{
 const h=await load('mos-handoff.mjs');
 for(const g of [undefined,{},{enabled:false},{enabled:true},{enabled:'true',operatorApproved:'true'}]){
  const s=h.handoffStatus(g);
  assert.equal(s.sent,false);assert.equal(s.state,'operator_approval_required');
  assert.equal(s.label,'Verbindung vorbereitet – Freigabe durch Betreiber nötig');
 }
 const on=h.handoffStatus({enabled:true,operatorApproved:true});
 assert.equal(on.sent,false);assert.equal(on.state,'awaiting_server_signature');
});

test('page modules contain no transport, secrets or server code',async()=>{
 for(const f of ['mos-handoff.mjs','mos-handoff-ui.mjs','local-store.mjs','website-handoff.mjs']){
  const s=await readFile(join(dir,f),'utf8');
  assert.doesNotMatch(s,/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|node:|process\.env|createHmac|https?:\/\//,f);
 }
 for(const page of ['automation-studio','controlling','crm','logistics-workbench','ramp-register']){
  assert.match(await readFile(join(dir,page+'.html'),'utf8'),/default-src 'none'/,page);
 }
});

test('landing draft input is accepted by the existing server-side V2 signer',async()=>{
 const h=await load('mos-handoff.mjs'),w=await load('website-handoff.mjs'),wb=await load('website-builder.mjs');
 const legacy=w.websiteBuilderHandoff(wb.example()).input.landingDraft;
 assert.equal(legacy.audience,undefined);
 const payload=w.websiteBuilderHandoff({...wb.example(),audience:'Lagerleitung und Disposition'});
 const input=payload.input.landingDraft;
 assert.equal(input.topic,'Wartezeiten sichtbar machen.');assert.equal(input.benefits.length,3);assert.equal(input.audience,'Lagerleitung und Disposition');
 const tenantId=randomUUID(),orderId=randomUUID(),approvalId=randomUUID(),userId=randomUUID(),goal='Landingpage-Entwurf';
 const capabilityId='landing_page.draft.generate';
 const canonical=JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(k=>[k,input[k]])));
 const step={requestId:randomUUID(),tenantId,orderId,approvalId,inputHash:'sha256:'+createHash('sha256').update(canonical).digest('hex')};
 const signed=prepareJournalRequest({order:{id:orderId,tenantId,goal,capabilityId,mode:'draft_only'},approval:{id:approvalId,userId,tenantId,orderId,goal,capabilityId,approved:true,expiresAt:NOW+60000,mode:'draft_only'},capability:{capabilityId,tenantId,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'},step,input,now:NOW,secret:'a'.repeat(64)});
 assert.match(signed.signature,/^[a-f0-9]{64}$/);
 assert.deepEqual(JSON.parse(signed.requestRaw).input,input);
 // hostile text is neutralised to the signer's rules, never passed through
 const hostile=h.landingDraftInput({topic:'<b>Hi</b>\u0000',benefits:['a','b'],steps:['x','<y>','z']});
 assert.equal(hostile.topic,'b Hi /b');assert.equal(hostile.benefits,undefined);assert.deepEqual(hostile.steps,['x','y','z']);
 assert.throws(()=>h.landingDraftInput({topic:'<>'}),/Thema/);
 assert.ok(h.landingDraftInput({topic:'x'.repeat(200)}).topic.length<=90);
});

test('every program produces a valid, verifiable handoff from its demo data',async()=>{
 const h=await load('mos-handoff.mjs');
 const crm=await load('crm.mjs'),ramp=await load('ramp-register.mjs'),lw=await load('logistics-workbench.mjs');
 const auto=await load('automation-studio.mjs'),ctl=await load('controlling.mjs'),web=await load('website-handoff.mjs'),ss=await load('sections-studio.mjs'),wb=await load('website-builder.mjs');
 const report=ctl.calculateReport(ctl.demoSources(),'2026-12-15');
 const payloads={
  'crm':crm.handoffPayload(crm.demo(),'2026-12-15'),
  'ramp-register':ramp.handoffPayload(ramp.demoRows(),{waitLimit:30}),
  'logistics-workbench':lw.handoffPayload(lw.demo()),
  'automation-studio':auto.handoffPayload(auto.demoWorkflow(),auto.runWorkflow(auto.demoWorkflow())),
  'controlling':ctl.handoffPayload(report),
  'sections-studio':web.sectionsHandoff({version:1,color:'#183b32',sections:ss.SECTION_TEMPLATES.barber.sections.map(id=>ss.createSection(id))}),
  'website-builder':web.websiteBuilderHandoff(wb.example())
 };
 for(const [program,{goal,input}] of Object.entries(payloads)){
  const r=await h.buildHandoffRequest({program,goal,input,now:NOW,requestId:RID});
  assert.equal(await h.verifyHandoffRequest(JSON.parse(JSON.stringify(r))),true,program);
 }
 assert.equal(payloads.crm.input.records.length,2,'won records are not followed up');
 assert.equal(payloads.controlling.input.verifiedRevenue,false);
});

test('program handoffs refuse empty or invalid program state',async()=>{
 const crm=await load('crm.mjs'),ramp=await load('ramp-register.mjs'),lw=await load('logistics-workbench.mjs');
 const auto=await load('automation-studio.mjs'),ctl=await load('controlling.mjs'),web=await load('website-handoff.mjs');
 assert.throws(()=>crm.handoffPayload([],'2026-12-15'),/Noch keine/);
 assert.throws(()=>crm.handoffPayload(crm.demo().filter(r=>r.stage==='won'),'2026-12-15'),/Keine offenen/);
 assert.throws(()=>crm.handoffPayload([{id:'x'}],'2026-12-15'));
 assert.throws(()=>ramp.handoffPayload([]),/Noch keine/);
 assert.throws(()=>lw.handoffPayload({shift:[],returns:[]}),/Noch keine/);
 assert.throws(()=>auto.handoffPayload({...auto.demoWorkflow(),name:''}));
 assert.throws(()=>ctl.handoffPayload(ctl.calculateReport(ctl.emptySources(),'2026-12-15')),/Noch keine Quelle/);
 assert.throws(()=>web.websiteBuilderHandoff(null),/HTML-Entwurf/);
 assert.throws(()=>web.sectionsHandoff({version:1,color:'red',sections:[]}));
 assert.throws(()=>web.validateSectionsProject({version:1,color:'#000000',sections:[{id:'unknown',key:'k',title:'',body:'',detail:'',cta:''}]}));
});

test('local store round-trips validated data and never loads corrupt data',async()=>{
 const {makeStore}=await load('local-store.mjs'),crm=await load('crm.mjs');
 const storage=memoryStorage();
 const store=makeStore('crm',crm.validateList,storage);
 assert.deepEqual(store.load(),{ok:true,value:null,error:null});
 assert.equal(store.save(crm.demo()).ok,true);
 assert.deepEqual(store.load().value,crm.demo());
 assert.equal(store.save([{id:'bad'}]).ok,false,'invalid data is not written');
 assert.deepEqual(store.load().value,crm.demo());
 storage.raw.set(store.key,'{kaputt');
 const broken=store.load();assert.equal(broken.ok,false);assert.equal(broken.value,null);
 storage.raw.set(store.key,JSON.stringify([{...crm.demo()[0],stage:'hacked'}]));
 assert.equal(store.load().ok,false);
 assert.equal(makeStore('crm',crm.validateList,memoryStorage({failWrites:true})).save(crm.demo()).ok,false);
 assert.equal(makeStore('crm',crm.validateList,null).load().ok,false);
 assert.throws(()=>makeStore('../x',crm.validateList,storage));
});

test('CRM CSV export is spreadsheet-safe',async()=>{
 const crm=await load('crm.mjs');
 const rows=[{...crm.demo()[0],company:'=HYPERLINK("x")',note:'a;b "c"'}];
 const csv=crm.pipelineCsv(rows);
 assert.ok(csv.startsWith('\ufeffID;Unternehmen;'));
 assert.match(csv,/;'=HYPERLINK\(""x""\)|;"'=HYPERLINK\(""x""\)"/);
 assert.match(csv,/"a;b ""c"""/);
 assert.match(csv,/;790\.00;250\.00;540\.00;/);
});

test('controlling takes over same-device program data without estimating missing sources',async()=>{
 const ctl=await load('controlling.mjs'),crm=await load('crm.mjs');
 const s=ctl.localSources({crm:crm.demo(),ramp:null});
 assert.equal(s.ramp,null);assert.equal(s.logistics,null);assert.equal(s.crm.length,3);
 assert.equal(ctl.calculateReport(s,'2026-12-15').sourceCount,1);
 assert.throws(()=>ctl.localSources({crm:[{id:'bad'}]}));
});

test('handoff freshness compares the current canonical goal and input, not a stale valid hash',async()=>{
 const {handoffMatchesCurrent}=await load('mos-handoff-ui.mjs')
 const request={goal:'Test',input:{a:1,b:2}};
 assert.equal(handoffMatchesCurrent(request,()=>({goal:' Test ',input:{b:2,a:1}})),true);
 assert.equal(handoffMatchesCurrent(request,()=>({goal:'Test',input:{a:1,b:3}})),false);
 assert.equal(handoffMatchesCurrent(request,()=>({goal:'Other',input:{a:1,b:2}})),false);
 assert.equal(handoffMatchesCurrent(request,()=>{throw Error('draft stale')}),false);
 assert.equal(handoffMatchesCurrent(null,()=>({goal:'Test',input:{a:1,b:2}})),false);
});


test('blocked localStorage getter is treated as an unavailable local store, not a startup crash',async()=>{
 const {makeStore}=await load('local-store.mjs');
 const prior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw new Error('storage denied');}});
  const local=makeStore('qa-blocked',x=>x);
  assert.equal(local.load().ok,false);assert.equal(local.save([]).ok,false);
 }finally{if(prior)Object.defineProperty(globalThis,'localStorage',prior);else delete globalThis.localStorage;}
});

test('section layout does not invent business claims; explicit optional briefing survives signer validation',async()=>{
 const h=await load('mos-handoff.mjs'),web=await load('website-handoff.mjs'),ss=await load('sections-studio.mjs');
 const project={version:1,color:'#183b32',sections:ss.SECTION_TEMPLATES.craft.sections.map(id=>ss.createSection(id))};
 const layout=web.sectionsHandoff(project).input;
 assert.deepEqual(layout.landingDraft,{topic:project.sections[0].title,pageGoal:'lead'});
 assert.equal(layout.structure.length,project.sections.length);
 const briefing={audience:'Bauleitung',problem:'Klärfälle werden manuell erfasst.',solution:'Anfragen strukturiert übergeben.',offer:'Pilot nach Abstimmung.',benefits:['Status klar anzeigen','Rückfragen dokumentieren','Übergaben vorbereiten']};
 assert.deepEqual(web.validateSectionsProject({...project,briefing}),{...project,briefing});
 assert.deepEqual(web.validateSectionsProject({...project,briefing:{audience:' '}}),project);
 assert.throws(()=>web.validateSectionsProject({...project,briefing:{privateData:'x'}}));
 assert.throws(()=>web.validateSectionsProject({...project,briefing:{benefits:['eins','zwei']}}));
 const input=web.sectionsHandoff({...project,briefing}).input.landingDraft;
 assert.deepEqual(input,{topic:project.sections[0].title,...briefing,pageGoal:'lead'});
 const tenantId=randomUUID(),orderId=randomUUID(),approvalId=randomUUID(),userId=randomUUID(),goal='Landingpage-Entwurf',capabilityId='landing_page.draft.generate';
 const canonical=JSON.stringify(Object.fromEntries(Object.keys(input).sort().map(k=>[k,input[k]])));
 const step={requestId:randomUUID(),tenantId,orderId,approvalId,inputHash:'sha256:'+createHash('sha256').update(canonical).digest('hex')};
 const signed=prepareJournalRequest({order:{id:orderId,tenantId,goal,capabilityId,mode:'draft_only'},approval:{id:approvalId,userId,tenantId,orderId,goal,capabilityId,approved:true,expiresAt:NOW+60000,mode:'draft_only'},capability:{capabilityId,tenantId,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'},step,input,now:NOW,secret:'a'.repeat(64)});
 assert.deepEqual(JSON.parse(signed.requestRaw).input,input);
 assert.equal(await h.verifyHandoffRequest(await h.buildHandoffRequest({program:'sections-studio',...web.sectionsHandoff({...project,briefing}),now:NOW,requestId:RID})),true);
});


test('local four-step funnel cannot silently become a landing-page handoff',async()=>{
 const h=await load('mos-handoff.mjs'),w=await load('website-handoff.mjs'),wb=await load('website-builder.mjs');
 const page={...wb.example(),layout:'funnel',audience:'Fiktive Lagerleitung'};
 assert.match(wb.generatePage(page),/Schritt 4 von 4/);
 assert.equal(wb.importProject(wb.exportProject(page)).layout,'funnel');
 assert.throws(()=>w.websiteBuilderHandoff(page),/Funnel.*lokal/);
 const legitimate=w.websiteBuilderHandoff({...page,layout:'service'});
 const wrong={...legitimate,input:{...legitimate.input,design:{...legitimate.input.design,layout:'funnel'}}};
 await assert.rejects(h.buildHandoffRequest({program:'website-builder',...wrong,now:NOW,requestId:RID}),/Funnel.*lokal/);
 const original=await h.buildHandoffRequest({program:'website-builder',...legitimate,now:NOW,requestId:RID});
 const legacy={...original,goal:wrong.goal,input:wrong.input};
 const {integrity,...unsigned}=legacy;
 legacy.integrity='sha256:'+createHash('sha256').update(h.canonicalJson(unsigned)).digest('hex');
 await assert.rejects(h.verifyHandoffRequest(legacy),/Funnel.*lokal/);
 assert.equal(await h.verifyHandoffRequest(original),true);
});

test('four-step funnel exports a separate local input packet, never a request or authority',async()=>{
 const w=await load('website-handoff.mjs'),wb=await load('website-builder.mjs');
 const page={...wb.example(),layout:'funnel',audience:'Fiktive Lagerleitung'};
 const packet=w.websiteFunnelPreviewInput(page,false);
 assert.equal(packet.protocol,'customer_funnel_preview_v1');
 assert.equal(packet.kind,'mos.customer.funnel.preview_input');
 assert.equal(packet.capabilityId,'funnel.draft.generate');
 assert.equal(packet.mode,'draft_only');assert.equal(packet.effect,'none');
 assert.equal(packet.authority,'none');assert.equal(packet.executionAuthorized,false);
 assert.equal(packet.input.minorsInvolved,false);
 assert.deepEqual(packet.input.steps.map(s=>s.stage),['problem','solution','benefits','offer']);
 assert.deepEqual(packet.input.steps.map(s=>s.note),[page.problem,page.solution,page.benefits.join('; '),page.offer]);
 assert.equal(packet.input.audience,page.audience);
 for(const k of ['requestId','signature','approvalId','jobId'])assert.equal(Object.hasOwn(packet,k),false);
 assert.throws(()=>w.websiteFunnelPreviewInput(page,undefined));
 assert.throws(()=>w.websiteFunnelPreviewInput({...page,audience:''},false));
 assert.throws(()=>w.websiteFunnelPreviewInput({...page,offer:'x'.repeat(300)},false));
 assert.throws(()=>w.websiteFunnelPreviewInput({...page,cta:'test@example.com'},false));
 assert.throws(()=>w.websiteFunnelPreviewInput({...page,audience:'Kinder und Jugendliche'},false),/Minderjährige/);
});

test('controlling budget briefing preserves partial source scope and never derives cash from pipeline',async()=>{
 const ctl=await load('controlling.mjs'),crm=await load('crm.mjs'),h=await load('mos-handoff.mjs');
 const report=ctl.calculateReport({ramp:null,logistics:null,crm:crm.demo()},'2026-12-25');
 const labels={ramp:'Nicht geladen',logistics:'Nicht geladen',crm:'Importiert (nicht extern verifiziert)'};
 const p=ctl.handoffPayload(report,labels);
 assert.equal(p.input.scope,'all_imported_records');assert.equal(p.input.asOfAppliesTo,'crm_followup_only');
 assert.deepEqual(p.input.sourceOrigins,{ramp:'missing',logistics:'missing',crm:'imported_unverified'});
 assert.equal(p.input.verifiedRevenue,false);assert.equal(p.input.fundingVerified,false);
 for(const key of ['actualRevenueCents','cashBalanceCents','availableBudgetCents','plannedSpendingCents'])assert.equal(p.input[key],null);
 assert.equal(p.input.crm.openNetCents,199000);assert.equal(p.input.crm.wonNetCents,50000);assert.equal(p.input.crm.dueCount,2);
 assert.equal(p.input.delivery,null);assert.equal(p.input.logistics,null);
 const envelope=await h.buildHandoffRequest({program:'controlling',...p,now:NOW,requestId:RID});
 assert.equal(await h.verifyHandoffRequest(envelope),true);assert.equal(envelope.effect,'none');
 assert.deepEqual(ctl.handoffPayload(report).input.sourceOrigins,{ramp:'missing',logistics:'missing',crm:'unknown_unverified'});
 for(const bad of [{...labels,ramp:'Lokal aus Programm (dieses Gerät)'},{...labels,crm:'Nicht geladen'},{...labels,crm:'Live geprüft'},{...labels,crm:{}}])assert.throws(()=>ctl.handoffPayload(report,bad));
 for(const bad of [{...report,sourceCount:3},{...report,scope:'as_of_all'},{...report,verifiedRevenue:true},{...report,externalExecution:true}])assert.throws(()=>ctl.handoffPayload(bad,labels));
 const all=ctl.calculateReport(ctl.demoSources(),'2026-12-25');
 assert.deepEqual(ctl.handoffPayload(all,{ramp:'Synthetische Beispieldaten',logistics:'Lokal aus Programm (dieses Gerät)',crm:'Importiert (nicht extern verifiziert)'}).input.sourceOrigins,{ramp:'synthetic',logistics:'local_device_unverified',crm:'imported_unverified'});
});

test('QR-source funnel review preserves original page, native schema and exact independent checksums',async()=>{
 const qr=await load('touchpoint-review.mjs'),w=await load('website-handoff.mjs');
 const source=JSON.stringify({schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Musterlager Nord',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false},null,2);
 const idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen'};
 const original=await qr.buildTouchpointWebsite(source,()=>idea),raw=JSON.stringify(original,null,2),verified=await qr.readTouchpointWebsite(raw),page=verified.page;
 assert.equal(Object.hasOwn(page,'audience'),false);assert.throws(()=>w.websiteFunnelPreviewInput(page,false));
 const projected=w.qrFunnelPreviewInput(verified,page,'Lagerleitung',false,true);
 assert.deepEqual(projected,w.websiteFunnelPreviewInput({...page,audience:'Lagerleitung'},false));
 assert.equal(Object.hasOwn(page,'audience'),false);
 const packet=await w.createQrFunnelReviewReceipt(raw,page,'Lagerleitung',false,true);
 assert.equal(packet.review_acknowledged,true);assert.equal(packet.source_project_sha256,original.source_sha256);assert.equal(packet.source_transfer_sha256,original.integrity_sha256);assert.equal(packet.source_idea_sha256,original.idea_sha256);
 assert.deepEqual(packet.native_preview_input,projected);assert.equal(packet.external_effect,false);assert.equal(packet.execution_authorized,false);assert.equal(packet.publish_authorized,false);
 const {integrity_sha256,...body}=packet;const sha=v=>'sha256:'+createHash('sha256').update(JSON.stringify(v)).digest('hex');
 assert.equal(packet.native_preview_input_sha256,sha(projected));assert.equal(integrity_sha256,sha(body));assert.doesNotMatch(JSON.stringify(packet),/example\.invalid|https?:\/\//);
 for(const a of ['', 'team@example.com','www.example.com','+49 123 456 789','Kinder und Jugendliche'])assert.throws(()=>w.qrFunnelPreviewInput(verified,page,a,false,true));
 assert.throws(()=>w.qrFunnelPreviewInput(verified,page,'Lagerleitung',false,false));
 assert.throws(()=>w.qrFunnelPreviewInput(verified,{...page,headline:'Anderer Entwurf'},'Lagerleitung',false,true));
 assert.throws(()=>w.qrFunnelPreviewInput(verified,{...page,audience:'Lagerleitung'},'Lagerleitung',false,true));
 await assert.rejects(w.createQrFunnelReviewReceipt(JSON.stringify({...original,page:{...page,offer:'Andere Version'}},null,2),page,'Lagerleitung',false,true));
 assert.equal(w.qrFunnelPreviewInput(verified,page,'Kinder und Jugendliche',true,true).input.minorsInvolved,true);
});

test('QR client dossier has exact reviewed HTML and receipt, offline navigation and no authority',async()=>{
 const qr=await load('touchpoint-review.mjs'),w=await load('website-handoff.mjs');
 const source=JSON.stringify({schema:'mos-qr-touchpoint-v1',status:'local_draft',idea_id:71,brand:'Muster & Nord',headline:'Rampen-Anmeldung vorbereiten',target_url:'https://example.invalid/rampen-anmeldung',theme:'dark',external_effect:false,publish_authorized:false},null,2);
 const idea={id:71,category:'Lager, Logistik & Industrie',title:'Rampen-Anmeldung',format:'Tor-Schild',experience:'Anlieferart und Slot sicher anfragen, keine Buchung ohne Prüfung',measure:'Vollständige Rampenanfragen'};
 const original=await qr.buildTouchpointWebsite(source,()=>idea),raw=JSON.stringify(original,null,2),verified=await qr.readTouchpointWebsite(raw),page=verified.page;
 const originalHtml=w.generateQrBoundWebsite(page,verified),r=await w.createQrFunnelDossier(raw,page,'Lagerleitung',false,true,originalHtml);
 const sha=v=>'sha256:'+createHash('sha256').update(v).digest('hex');
 assert.equal(r.sourceHtmlSha256,sha(originalHtml));assert.equal(r.previewSha256,sha(originalHtml.replace(/href="(#(?:start|problem|loesung|vorteile|angebot|transformation))"/g,'href="about:srcdoc$1"')));
 assert.deepEqual(r.reviewReceipt,await w.createQrFunnelReviewReceipt(raw,page,'Lagerleitung',false,true));
 assert.equal(r.external_effect,false);assert.equal(r.publish_authorized,false);assert.equal(r.execution_authorized,false);
 assert.match(r.html,/Muster &amp; Nord/);assert.match(r.html,/sandbox="" referrerpolicy="no-referrer" srcdoc="/);assert.match(r.html,/about:srcdoc#problem/);assert.match(r.html,/Vollständige Rampenanfragen/);
 assert.doesNotMatch(r.html,/example\.invalid|https?:\/\/|<script\b|<form\b/);assert.match(r.html,/Keine tatsächlichen Ergebnisse gemessen/);
 for(const hash of [r.sourceHtmlSha256,r.previewSha256,r.reviewReceipt.integrity_sha256,r.reviewReceipt.source_transfer_sha256])assert.ok(r.html.includes(hash));
 await assert.rejects(w.createQrFunnelDossier(raw,page,'Lagerleitung',false,true,originalHtml+'<script>alert(1)</script>'));
 await assert.rejects(w.createQrFunnelDossier(raw,page,'Lagerleitung',false,false,originalHtml));
 await assert.rejects(w.createQrFunnelDossier(raw,page,'Kinder und Jugendliche',false,true,originalHtml));
 await assert.rejects(w.createQrFunnelDossier(raw,{...page,headline:'Abweichung'},'Lagerleitung',false,true,originalHtml));
 await assert.rejects(w.createQrFunnelDossier(raw,page,'test@example.invalid',false,true,originalHtml));
 await assert.rejects(qr.buildTouchpointWebsite(source.replace('Muster & Nord','<img src=x onerror=alert(1)>'),()=>idea));
 const minors=await w.createQrFunnelDossier(raw,page,'Kinder und Jugendliche',true,true,originalHtml);assert.match(minors.html,/Minderjährige einbezogen/);
});
