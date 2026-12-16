import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebsiteDraft} from './direct-website.mjs';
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
