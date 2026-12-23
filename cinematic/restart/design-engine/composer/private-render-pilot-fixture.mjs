
/** Synthetic authority fixtures for isolated CI only. No live Core or PostgreSQL. */
import assert from 'node:assert/strict';
import {loadEngine} from './compose.mjs';
import {prospectDesignRegistry} from './prospect-brief.mjs';
import {REGISTRY_REVIEW_COMMIT} from './private-renderer.mjs';
import {makePrivateStudioV2Pilot} from './private-render-pilot.mjs';
export const tenant='11111111-1111-4111-8111-111111111111',order='22222222-2222-4222-8222-222222222222',approval='33333333-3333-4333-8333-333333333333',user='44444444-4444-4444-8444-444444444444',session='55555555-5555-4555-8555-555555555555',resultRef='66666666-6666-4666-8666-666666666666',now=100000;
export const engine=loadEngine(),manifest=prospectDesignRegistry(engine.registry);
export function createSyntheticPilot(store,{enabled=true,template='undertone',name='Muster Studio Nord',authMode='valid',jobMode='valid'}={}){
 const identity={userId:user,sessionId:session,expiresAt:now+120000};
 const row={approval_id:approval,tenant_id:tenant,order_id:order,requester:user,session_id:session,goal:'Synthetic private render pilot',input:{topic:'Independent sample design'},protocol_version:2,expires_ms:String(now+60000)};
 const grant={tenantId:tenant,capabilityId:'landing_page.draft.generate',tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only'};
 const scope={tenantKind:'customer',tenantId:tenant,ownerId:user,requestId:approval,missionId:order,stepIndex:1};
 const t=manifest.templates.find(x=>x.id===template);
 let authCalls=0,queryCalls=0,jobCalls=0;
 const options={enabled,store,engine,now:()=>now,
  authenticate:async()=>{authCalls++;return authMode==='missing'||(authMode==='expire-after-render'&&authCalls>1)?null:identity},
  query:async(sql,params)=>{queryCalls++;assert.deepEqual(params,[approval,user,session]);assert.match(sql,/a.protocol_version=2/);assert.match(sql,/m.active/);return {rows:authMode==='foreign-row'?[{...row,requester:session}]:[row]}},
  resolveCapability:async()=>grant,
  loadVerifiedJob:async(a)=>{jobCalls++;const actualName=jobMode==='changed'&&jobCalls>1?'Muster Studio Süd':name;
   return {inputHash:jobMode==='wrong-hash'?'sha256:'+'x'.repeat(64):a.step.inputHash,
    verifiedOutcome:{status:'draft_ready',tenantId:tenant,orderId:order,approvalId:approval,requestId:approval,resultRef,reviewRequired:true,productionReady:jobMode==='production',payload:{payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',offer_ref:null,claims_verified:false,legal:{order_on_page:false}}},
    request:{schemaVersion:1,context:jobMode==='foreign-scope'?{...scope,tenantId:order}:scope,design:{id:t.id,registryVersion:manifest.schemaVersion,commit:t.source.commit,kind:t.kind,origin:t.source.repo,license:t.source.license,registryReviewCommit:REGISTRY_REVIEW_COMMIT},brief:{mode:'synthetic',template:t.id,name:actualName,officialUrl:'',checkedOn:'',services:[{label:'Fiktive Leistung A',sourceUrl:''},{label:'Fiktive Leistung B',sourceUrl:''}]}}};
  }};
 return {run:makePrivateStudioV2Pilot(options),scope,counters:()=>({authCalls,queryCalls,jobCalls})};
}
