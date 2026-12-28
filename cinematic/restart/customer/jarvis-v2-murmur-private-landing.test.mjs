import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFaithfulMurmurLanding} from './jarvis-v2-murmur-private-landing.mjs';
import {makeTrustedMurmurLandingPreparer,makeTrustedRenderPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
import {renderFullNativeOfflineProof} from '../design-engine/composer/full-native-offline-proof.mjs';
import {decode,sectionMarkup,textNodes} from '../design-engine/composer/template.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const fixed=renderFullNativeOfflineProof();
const styles=h=>[...h.matchAll(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi)].map(m=>m[0]);
const leaves=(v,path='$')=>v===null||typeof v!=='object'||Array.isArray(v)&&!v.length?[[path,v]]:Object.entries(v).flatMap(([k,x])=>leaves(x,path+'.'+k));
const expected=(p)=>new Map(leaves(p));
function checkMapped(r,p){
 const sections=sectionMarkup(r.html),fields=expected(p);
 assert.deepEqual([...sections.keys()],[...sectionMarkup(fixed.html).keys()]);
 assert.deepEqual(styles(r.html),styles(fixed.html));
 assert.deepEqual(r.receipt.mediaAssets,fixed.receipt.mediaAssets);
 assert.equal(r.receipt.contentHash,hash(Buffer.from(r.html)));assert.equal(r.receipt.bytes,Buffer.byteLength(r.html));
 assert.equal(r.receipt.storage,'none');assert.equal(r.receipt.browserQa,'not_run');assert.equal(r.receipt.productionReady,false);assert.equal(r.receipt.externalActions,false);assert.equal(r.receipt.published,false);
 assert.equal(r.receipt.fullApprovedFields,fields.size);
 const rows=[...r.html.matchAll(/<dd data-mos-approved-field="([^"]*)"[^>]*>([^<]*)<\/dd>/g)];
 assert.equal(rows.length,fields.size);assert.equal(new Set(rows.map(m=>decode(m[1]))).size,fields.size);
 for(const [,key,value]of rows){assert(fields.has(decode(key)));assert.deepEqual(JSON.parse(decode(value)),fields.get(decode(key)))}
 const mapped=r.receipt.mappedNativeFields;
 assert.equal(mapped.length,8+p.benefits.length+p.how_it_works.length);
 for(const {path,anchor,index} of mapped){assert(fields.has(path));assert.equal(decode(textNodes(sections.get(anchor).markup).filter(n=>n.slot)[index].text.trim()),fields.get(path))}
 const staticPaths=['$.hero.headline','$.hero.subheadline','$.cta.label','$.target_audience','$.problem','$.solution','$.offer_text','$.topic_title'];
 assert.deepEqual(new Set(mapped.map(x=>x.path)),new Set([...staticPaths,...p.benefits.map((_,i)=>'$.benefits.'+i),...p.how_it_works.map((_,i)=>'$.how_it_works.'+i)]));
 assert(!/Pick-Konzept|Muster Prozessstudio Nord|Seriennummernabweichung/.test(r.html));
 assert.equal([...r.html.matchAll(/<(?:input|textarea)\b[^>]*\breadonly\b[^>]*>/g)].length,4);
}
test('exact original Murmur scenes, all 66 approved fields and 14 native primary values',()=>{
 const p=pilotPayload(),r=renderFaithfulMurmurLanding(pilotInput,p);checkMapped(r,p);
 assert.equal(r.receipt.sections,12);assert.equal(r.receipt.fullApprovedFields,66);assert.equal(r.receipt.mappedNativeFields.length,14);
 assert.equal(r.receipt.licenseCount,4);
 assert.equal(renderFaithfulMurmurLanding(pilotInput,p).html,r.html);
});
function extended(){
 const i=structuredClone(pilotInput),p=pilotPayload();
 i.benefits.push('Klare Zuständigkeit','Offene Prüfnotizen');p.benefits=[...i.benefits];i.steps.push('Prüfung vorbereiten','Freigabe abstimmen');p.how_it_works=[...i.steps];p.word_count+=8;
 assert(validateCustomerLandingDraft(p,i));return {i,p};
}
test('five benefits and five steps are not truncated or dropped',()=>{const {i,p}=extended();const r=renderFaithfulMurmurLanding(i,p);checkMapped(r,p);assert.equal(r.receipt.mappedNativeFields.length,18);assert.equal(r.receipt.fullApprovedFields,70)});
test('valid too-long native source is rejected, not shortened; tampered or malformed copies denied',()=>{
 const i=structuredClone(pilotInput),p=pilotPayload();i.benefits[0]='A'.repeat(110);p.benefits[0]=i.benefits[0];p.word_count-=1;
 assert(validateCustomerLandingDraft(p,i));assert.throws(()=>renderFaithfulMurmurLanding(i,p),/UNCONFIRMED/);
 for(const changed of [{...pilotPayload(),problem:'Andere Angabe'},{...pilotPayload(),social_proof:['falsche Stimme']},{...pilotPayload(),legal:{...pilotPayload().legal,order_on_page:true}}])assert.throws(()=>renderFaithfulMurmurLanding(pilotInput,changed),/UNCONFIRMED/);
 const getter=pilotPayload();Object.defineProperty(getter,'problem',{get(){throw Error('getter called')},enumerable:true});assert.throws(()=>renderFaithfulMurmurLanding(pilotInput,getter),/UNCONFIRMED/);
});
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0'),t=1900000000000;
function setup(i=pilotInput,p=pilotPayload()){
 let at=t,reads=0;const inputBytes=Buffer.from(JSON.stringify(i,null,1)),binding={tenantId:id(1),userId:id(2),sessionId:id(3),orderId:id(4),approvalId:id(5),requestId:id(5),missionId:id(6),resultRef:id(7),intentId:id(8),stepIndex:1,approvedInputHash:hash(inputBytes),coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)};
 const outcome={status:'draft_ready',tenantId:binding.tenantId,orderId:binding.orderId,approvalId:binding.approvalId,requestId:binding.requestId,resultRef:binding.resultRef,productionReady:false,reviewRequired:true,payload:p};
 const row={binding:{...binding},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:t-1,sessionExpiresAt:t+100,approvalExpiresAt:t+100,grantExpiresAt:t+100,intentExpiresAt:t+100,intentState:'pending_review',inputBytes,outcomeBytes:Buffer.from(JSON.stringify(outcome))};
 const readVerifiedSource=async asked=>{reads++;assert.deepEqual(asked,binding);return row};
 const opts={readVerifiedSource,now:()=>at};
 return {binding,row,outcome,preparer:makeTrustedMurmurLandingPreparer(opts),old:makeTrustedRenderPreparer(opts),get reads(){return reads},setAt:v=>{at=v}};
}
test('same strict owner/session/grant/intent reader, full native proof cannot be forged or cross-used',async()=>{
 const x=setup(),token=await x.preparer.prepare(x.binding),proof=x.preparer.inspect(token,x.binding);
 assert.equal(x.reads,1);assert.equal(proof.scope,'local-faithful-landing-only');assert.equal(proof.renderApprovalIssued,false);
 assert.equal(proof.receipt.contentHash,hash(proof.bytes));assert.equal(proof.approvedInputHash,hash(x.row.inputBytes));assert.equal(proof.sourceOutcomeHash,hash(x.row.outcomeBytes));assert.equal(proof.receipt.approvedInputHash,proof.approvedInputHash);assert.equal(proof.receipt.sourceOutcomeHash,proof.sourceOutcomeHash);
 assert.equal(proof.receipt.scope.ownerId,x.binding.userId);assert.equal(proof.receipt.scope.requestId,x.binding.requestId);
 assert.throws(()=>x.old.inspect(token,x.binding),/UNCONFIRMED/);
 assert.throws(()=>x.preparer.inspect({},x.binding),/UNCONFIRMED/);
 assert.throws(()=>x.preparer.inspect(token,{...x.binding,sessionId:id(99)}),/UNCONFIRMED/);
 proof.bytes.fill(0);assert.equal(hash(x.preparer.inspect(token,x.binding).bytes),proof.receipt.contentHash);
 x.setAt(t-1);assert.throws(()=>x.preparer.inspect(token,x.binding),/UNCONFIRMED/);x.setAt(t+100);assert.throws(()=>x.preparer.inspect(token,x.binding),/UNCONFIRMED/);
 const full=extended(),y=setup(full.i,full.p);assert.equal(y.preparer.inspect(await y.preparer.prepare(y.binding),y.binding).receipt.mappedNativeFields.length,18);
 await assert.rejects(()=>y.old.prepare(y.binding),/UNCONFIRMED/);
});
test('foreign binding, altered actual persisted bytes, expired/revoked source, wrong intent and tampered outcome do not render',async()=>{
 for(const patch of [{binding:{tenantId:id(55)}},{activeOwner:false},{grantEnabled:false},{grantCheckedAt:t-86400000},{intentState:'approved'},{intentExpiresAt:t},{protocolVersion:1}]){
  const x=setup();if(patch.binding)x.row.binding={...x.binding,...patch.binding};else Object.assign(x.row,patch);
  await assert.rejects(()=>x.preparer.prepare(x.binding),/UNCONFIRMED/);
 }
 const x=setup();x.row.inputBytes=Buffer.from(JSON.stringify(pilotInput));await assert.rejects(()=>x.preparer.prepare(x.binding),/UNCONFIRMED/);
 const y=setup();y.outcome.payload.offer_text='Manipuliert';y.row.outcomeBytes=Buffer.from(JSON.stringify(y.outcome));await assert.rejects(()=>y.preparer.prepare(y.binding),/UNCONFIRMED/);
});

test('second five-by-five private brief survives a fresh preparer without reusing the pilot or a foreign session',async()=>{
 const {prepareNordsteg}=await import('./jarvis-v2-murmur-private-landing.qa-fixture.mjs');
 const {proof,input,payload,binding}=await prepareNordsteg();
 assert(validateCustomerLandingDraft(payload,input));
 checkMapped({html:proof.bytes.toString('utf8'),receipt:proof.receipt},payload);
 assert.equal(proof.receipt.fullApprovedFields,70);
 assert.equal(proof.receipt.mappedNativeFields.length,18);
 assert.equal(proof.receipt.contentHash,'a2511015e5f3dba4c602545bc2eec4cfa835bdc0b0bfa5dcf13a0bdab3ed84b0');
 assert.equal(proof.receipt.scope.tenantId,binding.tenantId);
 assert.equal(proof.receipt.scope.missionId,binding.missionId);
 assert(!proof.bytes.includes(pilotInput.topic));
 const {receiptHash,...body}=proof.receipt;
 assert.equal(receiptHash,hash(JSON.stringify(body)));
 const wrong=setup(input,payload);
 const token=await wrong.preparer.prepare(wrong.binding);
 const other=wrong.preparer.inspect(token,wrong.binding);
 // Same visible page, separate mission. A page digest alone is not a handoff.
 assert.equal(other.receipt.contentHash,proof.receipt.contentHash);
 assert.notEqual(other.receipt.receiptHash,receiptHash);
 assert.notEqual(other.sourceOutcomeHash,proof.sourceOutcomeHash);
 assert.throws(()=>wrong.preparer.inspect(token,binding),/UNCONFIRMED/);
 proof.bytes.fill(0);
 const fresh=await prepareNordsteg();
 assert.equal(fresh.proof.receipt.receiptHash,receiptHash);
 assert.equal(hash(fresh.proof.bytes),other.receipt.contentHash);
});
