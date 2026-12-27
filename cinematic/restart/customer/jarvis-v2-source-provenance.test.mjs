import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {makeJournalTransport,verifiedExchangeProvenance} from './jarvis-v2-transport.mjs';
import {makeSourceReceiptReview,isSourceReceiptReview} from './jarvis-v2-source-provenance.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const digest=x=>'sha256:'+createHash('sha256').update(x).digest('hex');
const now=1_900_000_000_000,secret='b'.repeat(64),qualifiedCommit='c'.repeat(40),grantHash='sha256:'+'1'.repeat(64),coreProjectRef='auhccyenplvtcxxjicjg';
const scope={tenantId:id(1),orderId:id(2),userId:id(3),sessionId:id(4),expiresAt:now+60000},requestId=id(5),resultRef=id(6),goal='Synthetic review',capabilityId='landing_page.draft.generate';
const canonical=JSON.stringify(Object.fromEntries(Object.keys(pilotInput).sort().map(k=>[k,pilotInput[k]])));
const fixture={order:{id:scope.orderId,tenantId:scope.tenantId,goal,capabilityId,mode:'draft_only'},approval:{id:requestId,userId:scope.userId,tenantId:scope.tenantId,orderId:scope.orderId,goal,capabilityId,mode:'draft_only',approved:true,expiresAt:now+30000},capability:{tenantId:scope.tenantId,capabilityId,tenantScoped:true,availability:'verfügbar',evidenceFresh:true,riskClass:'draft_only',evidenceHash:grantHash},step:{requestId,tenantId:scope.tenantId,orderId:scope.orderId,approvalId:requestId,inputHash:digest(canonical)},input:pilotInput};
async function exchange({replayed=false,proof=true,tamper=false}={}){
 let rawRequest,rawResponse;
 const t=makeJournalTransport({enabled:true,projectRef:coreProjectRef,secret,authorize:()=>structuredClone(fixture),validateDraft:()=>true,now:()=>now,provenanceScope:proof?{userId:scope.userId,sessionId:scope.sessionId,qualifiedCommit}:undefined,upstream:async(_,o)=>{
  rawRequest=o.body;rawResponse=JSON.stringify({version:2,requestId,issuedAt:now,requestHash:digest(rawRequest),result:{kind:'ready',resultRef,replayed,outcome:{status:'draft_ready',tenantId:scope.tenantId,orderId:scope.orderId,approvalId:requestId,productionReady:false,reviewRequired:true,payload:pilotPayload()}}});
  return new Response(rawResponse,{headers:{'content-type':'application/json','x-mos-customer-signature':tamper?'0'.repeat(64):createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:response\n'+rawResponse).digest('hex')}});
 }});
 const result=await t.exchange(requestId);return {result,rawRequest,rawResponse};
}
test('wire evidence is server-branded, immutable and excluded from public outcome',async()=>{
 const {result,rawRequest,rawResponse}=await exchange(),p=verifiedExchangeProvenance(result);
 assert.equal(p.requestSha256,digest(rawRequest));assert.equal(p.responseSha256,digest(rawResponse));
 assert.equal(p.sessionId,scope.sessionId);assert.equal(p.qualifiedCommit,qualifiedCommit);assert.equal(p.grantHash,grantHash);
 assert.equal(verifiedExchangeProvenance(structuredClone(result)),null);
 assert.throws(()=>{result.outcome.payload.hero.headline='tampered'});
 assert.throws(()=>{p.qualifiedCommit='a'.repeat(40)});
 assert.deepEqual(Object.keys(result).sort(),['kind','outcome','replayed','resultRef']);
 assert(!JSON.stringify(p).includes(secret));assert(!JSON.stringify(result).includes('requestSha256'));
});
test('replay, unbranded and bad signed bytes cannot issue a proof',async()=>{
 for(const args of [{replayed:true},{proof:false}])assert.equal(verifiedExchangeProvenance((await exchange(args)).result),null);
 await assert.rejects(exchange({tamper:true}));
});
test('one fixed completion denies foreign scope, source mutation, stale grant or commit before SQL',async()=>{
 const {result}=await exchange();let calls=0;const r=makeSourceReceiptReview({now:()=>now,query:async(sql,v)=>{calls++;assert.match(sql,/for share of a,o,m,g/);assert.match(sql,/m.role='owner'/);assert.match(sql,/convert_to\(e.input::text,'UTF8'\)/);assert.equal(v[4],requestId);return{rows:[{request_id:requestId}]}}});
 assert.equal(isSourceReceiptReview(r),true);assert.equal(isSourceReceiptReview({...r}),false);
 const base={result,scope,input:pilotInput,grantHash,qualifiedCommit};
 for(const k of ['tenantId','orderId','userId','sessionId'])await assert.rejects(r.complete({...base,scope:{...scope,[k]:id(99)}}));
 for(const changes of [{result:structuredClone(result)},{input:{...pilotInput,topic:'changed'}},{grantHash:'sha256:'+'2'.repeat(64)},{qualifiedCommit:'a'.repeat(40)},{scope:{...scope,expiresAt:now-1}}])await assert.rejects(r.complete({...base,...changes}));
 assert.equal(calls,0);
 const outcome=await r.complete(base);assert.equal(calls,1);assert.equal(outcome.resultRef,resultRef);assert.equal(outcome.requestId,requestId);assert.equal(outcome.productionReady,false);
 const late=makeSourceReceiptReview({query:()=>assert.fail('stale proof reached SQL'),now:()=>now+31000});await assert.rejects(late.complete(base));
});
