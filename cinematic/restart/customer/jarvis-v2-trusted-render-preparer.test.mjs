import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {makeTrustedRenderPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000,hash=b=>createHash('sha256').update(b).digest('hex');
function setup(){
 let at=t,reads=0;const inputBytes=Buffer.from(JSON.stringify(pilotInput,null,1)),binding={tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),missionId:id(6),resultRef:id(7),intentId:id(8),stepIndex:1,approvedInputHash:hash(inputBytes),coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)};
 const outcome={status:'draft_ready',tenantId:binding.tenantId,orderId:binding.orderId,approvalId:binding.approvalId,requestId:binding.requestId,resultRef:binding.resultRef,productionReady:false,reviewRequired:true,payload:pilotPayload()};
 const row={binding:{...binding},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+100,approvalExpiresAt:t+100,grantExpiresAt:t+100,intentExpiresAt:t+100,intentState:'pending_review',inputBytes,outcomeBytes:Buffer.from(JSON.stringify(outcome))};
 const readVerifiedSource=async asked=>{reads++;assert.deepEqual(asked,binding);return row};
 return {binding,row,outcome,preparer:makeTrustedRenderPreparer({readVerifiedSource,now:()=>at}),get reads(){return reads},setAt:v=>{at=v}};
}
test('real private renderer uses exact approved bytes and synthetic 3 benefits; immutable local proof only',async()=>{
 const x=setup(),token=await x.preparer.prepare(x.binding),p=x.preparer.inspect(token,x.binding);assert.equal(x.reads,1);
 assert.equal(p.receipt.contentHash,hash(p.bytes));assert.equal(p.approvedInputHash,hash(x.row.inputBytes));assert.equal(p.sourceOutcomeHash,hash(x.row.outcomeBytes));assert.equal(p.renderApprovalIssued,false);
 assert.equal(p.receipt.storage,'none');assert.equal(p.receipt.browserQa,'not_run');assert.equal(p.receipt.externalActions,false);
 for(const benefit of pilotInput.benefits)assert(p.bytes.toString().includes(benefit));
 assert.match(p.bytes.toString(),/Muster Digitale Wareneingangsprüfung im Lager/);
 p.bytes.fill(0);p.receipt.contentHash='wrong';assert.equal(hash(x.preparer.inspect(token,x.binding).bytes),x.preparer.inspect(token,x.binding).receipt.contentHash);
 assert.throws(()=>x.preparer.inspect({},x.binding),/UNCONFIRMED/);
 assert.throws(()=>setup().preparer.inspect(token,x.binding),/UNCONFIRMED/);
});
test('foreign scope, nonowner, disabled/stale grant, expired and nonpending intent rejected',async()=>{
 for(const patch of [{binding:{tenantId:id(55)}},{activeOwner:false},{grantEnabled:false},{grantCheckedAt:t-86400000},{intentState:'approved'},{intentExpiresAt:t},{protocolVersion:1}]){
  const x=setup();if(patch.binding)x.row.binding={...x.binding,...patch.binding};else Object.assign(x.row,patch);
  await assert.rejects(()=>x.preparer.prepare(x.binding),/UNCONFIRMED/);
 }
});
test('exact persisted input bytes and signed-result identity required',async()=>{
 for(const kind of ['input','payload','result','offer','getter']){const x=setup();
  if(kind==='input')x.row.inputBytes=Buffer.from(JSON.stringify(pilotInput));
  if(kind==='payload'){x.outcome.payload.problem='Other';x.row.outcomeBytes=Buffer.from(JSON.stringify(x.outcome))}
  if(kind==='result'){x.outcome.resultRef=id(99);x.row.outcomeBytes=Buffer.from(JSON.stringify(x.outcome))}
  if(kind==='offer'){x.outcome.productionReady=true;x.row.outcomeBytes=Buffer.from(JSON.stringify(x.outcome))}
  if(kind==='getter')Object.defineProperty(x.row,'inputBytes',{get(){throw Error('getter called')},enumerable:true});
  await assert.rejects(()=>x.preparer.prepare(x.binding),/UNCONFIRMED/);
 }
});
test('inspection denies expired and foreign sessions including clock rollback',async()=>{
 const x=setup(),token=await x.preparer.prepare(x.binding);assert.throws(()=>x.preparer.inspect(token,{...x.binding,sessionId:id(99)}),/UNCONFIRMED/);
 x.setAt(t-1);assert.throws(()=>x.preparer.inspect(token,x.binding),/UNCONFIRMED/);x.setAt(t+100);assert.throws(()=>x.preparer.inspect(token,x.binding),/UNCONFIRMED/);
});
