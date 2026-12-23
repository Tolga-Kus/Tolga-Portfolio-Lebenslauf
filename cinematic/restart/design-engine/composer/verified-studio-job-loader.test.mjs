
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {loadEngine} from './compose.mjs';
import {normalizeProspect,prospectDesignRegistry} from './prospect-brief.mjs';
import {makeVerifiedStudioJobLoader} from './verified-studio-job-loader.mjs';
import {pilotInput,pilotPayload} from '../../customer/jarvis-v2-landing-validator.fixture.mjs';
const tenant='11111111-1111-4111-8111-111111111111',order='22222222-2222-4222-8222-222222222222',approval='33333333-3333-4333-8333-333333333333',user='44444444-4444-4444-8444-444444444444',session='55555555-5555-4555-8555-555555555555',resultRef='66666666-6666-4666-8666-666666666666',now=100000;
const coreCommit='a'.repeat(40),evidenceHash='sha256:'+'b'.repeat(64),registry=loadEngine().registry,manifest=prospectDesignRegistry(registry);
const h=v=>createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const inputHash='sha256:'+h(JSON.stringify(Object.fromEntries(Object.keys(pilotInput).sort().map(k=>[k,pilotInput[k]]))));
const scope={tenantKind:'customer',tenantId:tenant,ownerId:user,requestId:approval,missionId:order,stepIndex:1};
const authority={order:{id:order,tenantId:tenant,goal:'Synthetic',capabilityId:'landing_page.draft.generate',mode:'draft_only'},approval:{id:approval,userId:user,tenantId:tenant,orderId:order,goal:'Synthetic',capabilityId:'landing_page.draft.generate',mode:'draft_only',approved:true,expiresAt:now+60000},capability:{tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only',evidenceHash},step:{requestId:approval,approvalId:approval,tenantId:tenant,orderId:order,inputHash},input:pilotInput};
const outcome=()=>({status:'draft_ready',tenantId:tenant,orderId:order,approvalId:approval,requestId:approval,resultRef,productionReady:false,reviewRequired:true,payload:pilotPayload()});
const row=()=>({slot:1,input:pilotInput,approval_id:approval,tenant_id:tenant,order_id:order,requester:user,session_id:session,expires_ms:String(now+60000),request_id:approval,outcome:outcome()});
const t=manifest.templates.find(x=>x.id==='murmur'),design={id:t.id,registryVersion:1,commit:t.source.commit,kind:t.kind,origin:t.source.repo,license:t.source.license,registryReviewCommit:'51c2e885a697e3e7839011328b92d527c852e18c'};
const facts=normalizeProspect({mode:'synthetic',template:t.id,name:'Muster Lager Nord',officialUrl:'',checkedOn:'',services:[{label:'Fiktive Wareneingangsprüfung',sourceUrl:''}]});
const binding=()=>({schemaVersion:1,context:scope,design,brief:facts,approvedInputHash:inputHash,coreResultRef:resultRef,renderApproval:{approved:true,approvedBy:user,approvedAt:now-1000,expiresAt:now+30000,briefSha256:h(facts),designSha256:h(design)},externalActions:false,publicationRequiresReview:true,published:false});
function setup({enabled=true,identity={userId:user,sessionId:session,expiresAt:now+120000},rows=[row()],bind=binding(),registryOverride=registry}={}){
 let auth=0,queries=0,bindings=0;
 const loader=makeVerifiedStudioJobLoader({enabled,coreCommit,registry:registryOverride,now:()=>now,authenticate:async()=>{auth++;return identity},query:async(sql,params)=>{
  queries++;assert.deepEqual(params,[approval,tenant,order,user,session,'auhccyenplvtcxxjicjg',coreCommit,evidenceHash]);assert.match(sql,/^select /);assert.doesNotMatch(sql,/\b(?:insert|update|delete|alter|grant)\s+\b/i);
  for(const clause of ['a.protocol_version=2','m.active','a.session_id=$5','r.request_id=a.approval_id',"r.status='draft_ready'",'g.enabled','g.core_commit=$7','g.evidence_hash=$8','g.expires_at>statement_timestamp()'])assert.ok(sql.includes(clause),clause);
  return {rows};
 },loadStoredBinding:async args=>{bindings++;assert.deepEqual(args,{context:scope,inputHash,coreResultRef:resultRef});return bind}});
 return {loader,counters:()=>({auth,queries,bindings})};
}
test('default-off, verified V2 persisted draft and fresh scoped grant yield exact private render request only',async()=>{
 const off=setup({enabled:false});assert.equal(await off.loader(authority),null);assert.deepEqual(off.counters(),{auth:0,queries:0,bindings:0});
 const f=setup(),job=await f.loader(authority);assert.equal(job.inputHash,inputHash);assert.deepEqual(job.verifiedOutcome,outcome());assert.deepEqual(job.request,{schemaVersion:1,context:scope,design,brief:facts});assert.deepEqual(f.counters(),{auth:1,queries:1,bindings:1});
});
test('reject invalid identity, wrong tenant/owner/session/receipt, expired approval, mutated claim before binding lookup',async()=>{
 for(const bad of [{identity:null},{identity:{userId:user,sessionId:session,expiresAt:now}},{rows:[]},{rows:[row(),row()]},{rows:[{...row(),tenant_id:order}]},{rows:[{...row(),requester:session}]},{rows:[{...row(),session_id:user}]},{rows:[{...row(),slot:0}]},{rows:[{...row(),expires_ms:String(now)}]},{rows:[{...row(),request_id:resultRef}]},{rows:[{...row(),input:{...pilotInput,offer:'Falscher Inhalt'}}]},{rows:[{...row(),outcome:{...outcome(),productionReady:true}}]},{rows:[{...row(),outcome:{...outcome(),payload:{...pilotPayload(),offer_text:'Nicht genehmigt'}}}]}]){
 const f=setup(bad);assert.equal(await f.loader(authority),null);assert.equal(f.counters().bindings,0);
 }
});
test('absent/foreign stored selection, changed design or facts, missing independent approval, source drift and unsafe policy all refuse',async()=>{
 const b=binding();
 const drift=structuredClone(registry);drift.templates[0].source.commit='f'.repeat(40);
 for(const bad of [null,{...b,context:{...scope,tenantId:order}},{...b,context:{...scope,stepIndex:2}},{...b,approvedInputHash:'sha256:'+'a'.repeat(64)},{...b,coreResultRef:approval},{...b,externalActions:true},{...b,published:true},{...b,renderApproval:{...b.renderApproval,approved:false}},{...b,renderApproval:{...b.renderApproval,expiresAt:now}},{...b,renderApproval:{...b.renderApproval,approvedBy:session}},{...b,renderApproval:{...b.renderApproval,briefSha256:'0'.repeat(64)}},{...b,brief:{...facts,name:'Muster Fremder Kunde'}},{...b,design:{...design,commit:'e'.repeat(40)}},{...b,design:{...design,license:'GPL'}},{...b,design:{...design,registryReviewCommit:'e'.repeat(40)}}])assert.equal(await setup({bind:bad}).loader(authority),null);
 assert.equal(await setup({registryOverride:drift}).loader(authority),null);
});
