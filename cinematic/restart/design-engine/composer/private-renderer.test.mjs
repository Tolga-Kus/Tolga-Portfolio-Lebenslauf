
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadEngine} from './compose.mjs';
import {prospectDesignRegistry} from './prospect-brief.mjs';
import {renderPrivateStudio,sha256,REGISTRY_REVIEW_COMMIT,REGISTRY_MANIFEST_SHA256} from './private-renderer.mjs';
const engine=loadEngine(),manifest=prospectDesignRegistry(engine.registry);
const scope={tenantKind:'customer',tenantId:'tenant_A',ownerId:'owner_A',requestId:'request_1',missionId:'mission_1',stepIndex:2};
const request=(t=manifest.templates[0],context=scope,name='Muster Unternehmen Nord')=>({schemaVersion:1,context,design:{id:t.id,registryVersion:manifest.schemaVersion,commit:t.source.commit,kind:t.kind,origin:t.source.repo,license:t.source.license,registryReviewCommit:REGISTRY_REVIEW_COMMIT},brief:{mode:'synthetic',template:t.id,name,officialUrl:'',checkedOn:'',services:[{label:'Fiktive Leistung',sourceUrl:''}]}});
test('all 13 actual renderer designs remain deterministic, pinned, offline and unapproved',()=>{
 assert.equal(manifest.templates.length,13);
 assert.equal(sha256(JSON.stringify(manifest)),REGISTRY_MANIFEST_SHA256);
 for(const t of manifest.templates){
  const q=request(t),r=renderPrivateStudio(q,scope,engine);
  assert.deepEqual(r,renderPrivateStudio(q,scope,engine),t.id);
  assert.equal(r.contentHash,sha256(r.html));assert.equal(r.receipt.contentHash,r.contentHash);
  assert.equal(r.receipt.bytes,Buffer.byteLength(r.html,'utf8'));assert.equal(r.receipt.designSourceVersion,t.source.commit);
  assert.equal(r.receipt.registryManifestSha256,REGISTRY_MANIFEST_SHA256);assert.deepEqual(r.receipt.scope,scope);
  assert.equal(r.receipt.browserQa,'not_run');assert.equal(r.receipt.storage,'none');
  assert.equal(r.receipt.published,false);assert.equal(r.receipt.externalActions,false);
  assert.equal(r.receipt.publicationRequiresReview,true);
  assert.match(r.html,/Permission is hereby granted, free of charge/);assert.match(r.html,/The above copyright notice and this permission notice/);
  if(t.kind==='native-8b'){
   const license=readFileSync(new URL('../vendor/templates/'+t.id+'/LICENSE',import.meta.url),'utf8');
   assert.ok(r.html.includes('<!--\n'+license+'-->'),t.id+' exact MIT notice');
   assert.equal(r.html.split(license).length,2,t.id+' single exact license');
  }
  assert.match(r.html,/prefers-reduced-motion/);assert.match(r.html,/animation-timeline/);
  assert.doesNotMatch(r.html,/<(?:form|iframe|object|embed)\b/i);
  assert.doesNotMatch(r.html,/<a\b[^>]*\bhref="(?!#)/i);
  assert.doesNotMatch(r.html,/\/design-engine\/fonts\//);
  assert.ok(!r.html.includes(scope.tenantId)&&!r.html.includes(scope.ownerId));
  assert.equal(r.receipt.motionReducedFallback,true);
  assert.equal(r.receipt.spatial,'css-perspective');
  assert.equal(r.receipt.runtimeScripts,t.kind==='native-8b'?2:1);
  if(t.id==='undertone'||t.id==='ashlar')assert.equal(r.receipt.nativeScenes.length,3);
  const {receiptHash,...receipt}=r.receipt;
  assert.equal(receiptHash,sha256(JSON.stringify({schemaVersion:1,context:r.context,design:r.design,receipt})));
 }
});
test('trusted scope mismatch refuses before source loading, same-content receipts bind isolated tenants',()=>{
 const q=request();
 for(const [k,v] of Object.entries({tenantId:'tenant_B',ownerId:'owner_B',requestId:'request_2',missionId:'mission_2',stepIndex:3,tenantKind:'owner'})){
  assert.throws(()=>renderPrivateStudio({...q,context:{...scope,[k]:v}},scope,undefined),/RENDER_(?:SCOPE_MISMATCH|CONTEXT_INVALID)/);
 }
 const other={...scope,tenantId:'tenant_B',ownerId:'owner_B'};
 assert.throws(()=>renderPrivateStudio(q,other,undefined),/RENDER_SCOPE_MISMATCH/);
 const one=renderPrivateStudio(q,scope,engine),two=renderPrivateStudio(request(manifest.templates[0],other),other,engine);
 assert.equal(one.contentHash,two.contentHash);assert.notEqual(one.receipt.receiptHash,two.receipt.receiptHash);
 const different=renderPrivateStudio(request(manifest.templates[0],other,'Muster Unternehmen Süd'),other,engine);
 assert.ok(!different.html.includes('Muster Unternehmen Nord')&&!one.html.includes('Muster Unternehmen Süd'));
 assert.notEqual(different.contentHash,one.contentHash);
 const owner={...scope,tenantKind:'owner',tenantId:scope.ownerId};
 assert.equal(renderPrivateStudio(request(manifest.templates[0],owner),owner,engine).context.tenantKind,'owner');
 assert.throws(()=>renderPrivateStudio(request(manifest.templates[0],{...owner,tenantId:'tenant_B'}),owner,engine),/RENDER_CONTEXT_INVALID/);
});
test('wrong design pin, schema, source drift and malformed evidence fail closed',()=>{
 const q=request();
 for(const [k,v] of Object.entries({id:'missing',registryVersion:2,commit:'a'.repeat(40),kind:'mit-static-adapter',origin:'other/repo',license:'GPL',registryReviewCommit:'a'.repeat(40)}))assert.throws(()=>renderPrivateStudio({...q,design:{...q.design,[k]:v}},scope,engine),/RENDER_(?:REGISTRY|DESIGN)_MISMATCH/);
 assert.throws(()=>renderPrivateStudio({...q,schemaVersion:2},scope,engine),/RENDER_REQUEST_INVALID/);
 assert.throws(()=>renderPrivateStudio({...q,published:true},scope,engine),/RENDER_REQUEST_INVALID/);
 assert.throws(()=>renderPrivateStudio({...q,brief:{...q.brief,template:'ashlar'}},scope,engine),/RENDER_TEMPLATE_MISMATCH/);
 const drift=structuredClone(engine.registry);drift.templates[0].source.commit='a'.repeat(40);
 assert.throws(()=>renderPrivateStudio(q,scope,{...engine,registry:drift}),/RENDER_REGISTRY_MISMATCH/);
 for(const nasty of [{...q.brief,name:'<img src=x>'},{...q.brief,services:[{label:'<script>evil()</script>',sourceUrl:''}]},{...q.brief,mode:'public-source',officialUrl:'https://example.com/?secret=foo',checkedOn:'2026-12-23'},{...q.brief,services:[{label:'Fiktive Leistung',sourceUrl:'https://external.example.com/'}]}]){
  assert.throws(()=>renderPrivateStudio({...q,brief:nasty},scope,engine),e=>e.message==='RENDER_BRIEF_INVALID');
 }
});

test('private owner-product pilot uses trusted exact content, rejects spoofed sources and never changes public route',async()=>{
 const {renderPrivateOwnerStudio}=await import('./private-renderer.mjs')
 const {ownerFixture,ownerScope}=await import('./owner-product-fixture.mjs')
 const t=manifest.templates.find(x=>x.id==='isle-thorne')
 const q={schemaVersion:1,context:ownerScope,design:request(t,ownerScope).design,briefHash:ownerFixture.briefHash}
 let reads=0
 const load=async scope=>{reads++;assert.deepEqual(scope,ownerScope);return structuredClone(ownerFixture)}
 const r=await renderPrivateOwnerStudio(q,ownerScope,load,engine)
 assert.equal(reads,1);assert.deepEqual(r,await renderPrivateOwnerStudio(q,ownerScope,load,engine))
 assert.equal(r.receipt.contentHash,sha256(r.html))
 assert.equal(r.receipt.runtimeScripts,1);assert.equal(r.receipt.browserQa,'not_run');assert.equal(r.receipt.storage,'none')
 assert.equal(r.receipt.published,false);assert.equal(r.receipt.externalActions,false)
 assert.match(r.html,/Interne Produktvorschau/);assert.match(r.html,/19,90/);assert.match(r.html,/Checkout deaktiviert/)
 assert.match(r.html,/Permission is hereby granted/);assert.ok(r.html.includes(ownerFixture.briefHash));assert.ok(r.html.includes(ownerFixture.name))
 assert.ok(!r.html.includes(ownerScope.ownerId));assert.ok(!r.html.includes(ownerFixture.sources.product.artifact_id))
 assert.doesNotMatch(r.html,/<(?:form|iframe|object|embed)\b/i)
 assert.doesNotMatch(r.html,/<a\b[^>]*\bhref="(?!#)/i)
 await assert.rejects(()=>renderPrivateOwnerStudio({...q,content:ownerFixture},ownerScope,load,engine),/OWNER_RENDER_REQUEST_INVALID/)
 await assert.rejects(()=>renderPrivateOwnerStudio({...q,briefHash:'sha256:'+'1'.repeat(64)},ownerScope,load,engine),/OWNER_BRIEF_INVALID/)
 await assert.rejects(()=>renderPrivateOwnerStudio(q,{...ownerScope,ownerId:'77777777-7777-4777-8777-777777777777',tenantId:'77777777-7777-4777-8777-777777777777'},load,engine),/RENDER_SCOPE_MISMATCH/)
 for(const bad of [{...ownerFixture,name:'<script>test</script>'},{...ownerFixture,proposedPrice:99},{...ownerFixture,externalActions:true},{...ownerFixture,sources:{...ownerFixture.sources,landing:{...ownerFixture.sources.landing,version:99}}}]){
  await assert.rejects(()=>renderPrivateOwnerStudio(q,ownerScope,async()=>bad,engine),/OWNER_BRIEF/)
 }
 const other=request(manifest.templates[0],ownerScope)
 await assert.rejects(()=>renderPrivateOwnerStudio({...q,design:other.design},ownerScope,load,engine),/OWNER_RENDER_DESIGN_NOT_READY/)
 assert.throws(()=>renderPrivateStudio({...request(t,ownerScope),brief:{mode:'owner-draft',template:t.id,name:ownerFixture.name,officialUrl:'',checkedOn:'',services:[{label:'Test',sourceUrl:''}]}},ownerScope,engine),/RENDER_BRIEF_INVALID/)
})
