import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebsiteDraft,createJarvisProduction} from './direct-website.mjs';
import * as builder from '../programs/website-builder.mjs';
import {cinematicPresets,cinematicExample} from '../programs/cinematic-scenes.mjs';
const input=p=>{const {benefits,...rest}=p;return {...rest,benefit1:benefits[0],benefit2:benefits[1],benefit3:benefits[2]}};
test('Jarvis renders user-supplied pages through the exact shared renderer',async()=>{
 const p={...builder.example(),brand:'Mein Betrieb',headline:'Individuelles Angebot',layout:'funnel'};
 const r=await createWebsiteDraft(input(p));
 assert.equal(r.html,builder.generatePage(p));assert.deepEqual(builder.importProject(r.project),p);
 assert.equal(r.reviewRequired,true);assert.equal(r.published,false);assert.equal(r.mode,'local_website_draft');
 assert.match(r.html,/Individuelles Angebot/);assert.match(r.html,/Schritt 4 von 4/);
});
test('all supported layouts generate editable local drafts',async()=>{
 const e=builder.example();
 for(const p of [{...e,layout:'service'},{...e,layout:'product'},{...e,layout:'funnel'},...cinematicPresets.map(p=>cinematicExample(p.id))]){
  const r=await createWebsiteDraft(input(p));
  assert.equal(builder.importProject(r.project).layout,p.layout);
  assert.doesNotMatch(r.html,/<script\b|<form\b/i);
  assert.equal(r.published,false);
 }
});
test('rejects forged actions, invalid layouts and fields without replacing claims',async()=>{
 const p=input(builder.example());
 await assert.rejects(createWebsiteDraft({...p,publish:'true'},()=>assert.fail('load')));
 await assert.rejects(createWebsiteDraft({...p,layout:'external'}));
 await assert.rejects(createWebsiteDraft({...p,offer:'x'.repeat(401)}));
 await assert.rejects(createWebsiteDraft({...p,brand:''}));
 const r=await createWebsiteDraft({...p,headline:'<script>alert(1)</script>'});
 assert.match(r.html,/&lt;script&gt;/);assert.doesNotMatch(r.html,/<script\b/i);
});

test('Jarvis delegates complete production to the exact shared factory',async()=>{
 const {exportProductionPackage}=await import('../programs/website-offer-factory.mjs');
 const brief={brand:'Test Atelier',sector:'fashion',audience:'Testkunden',service:'Individuelle Modeberatung',problem:'Auswahl ist aufwendig.',benefits:['Beratung vorbereiten','Varianten vergleichen','Auswahl eingrenzen'],price:'1490'};
 const r=await createJarvisProduction(brief,'cinematic');
 assert.equal(r.raw,exportProductionPackage(brief,'cinematic'));
 assert.equal(r.package.artifacts.length,3);
 assert.equal(r.package.executionAuthorized,false);
 assert.equal(r.package.offer.sendStatus,'DRAFT_ONLY');
 await assert.rejects(createJarvisProduction({...brief,send:true},'cinematic'));
 await assert.rejects(createJarvisProduction(brief,'unknown'));
});
