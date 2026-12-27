import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEngine } from './compose.mjs';
import { parseTemplate, textNodes } from './template.mjs';
import { reviewNative } from './native-review.mjs';
import * as installer from '../install.mjs';

const tags = markup => textNodes(markup).filter(n=>n.tag).map(n=>n.tag
  // Only preview-specific links and text status, and a rebased image path may differ.
  .replace(/\shref="[^"]*"/g,' href=""')
  .replace(/\sdata-sent="[^"]*"/g,' data-sent=""')
  .replace(/\.\.\/\.\.\/templates\/[\w-]+\/img\//g,'img/'));
test('every one of the twelve templates retains all original sections, tags, styles, runtime and motions',()=>{
 const engine=loadEngine(),dir=mkdtempSync(join(tmpdir(),'mos-branches-'));
 try{
  const updated=installer.buildBranchConcepts(dir,engine);
  const studio=installer.renderStudio(readFileSync(new URL('../studio/index.template.html',import.meta.url),'utf8'),updated);
  assert.match(studio,/id="live-brief" href="\.\/prospect\/\?template=undertone"/);
  let count=0;
  for(const t of engine.registry.templates){
   assert.ok(studio.includes('href="../design-engine/branchen/'+t.id+'/"'),t.id+' concept missing');
   assert.ok(studio.includes('data-template="'+t.id+'" data-src="../design-engine/branchen/'+t.id+'/#'),t.id+' gallery must keep full template and handoff ID');
   const html=readFileSync(join(dir,'design-engine','branchen',t.id,'index.html'),'utf8');
   const direct=readFileSync(join(dir,'design-engine',t.path,'index.html'),'utf8');
   assert.equal(direct,html.replaceAll('../../templates/'+t.id+'/img/','img/'),t.id+' same corrected copy at original URL');
   if(t.id==='two-buckets'){
    assert.match(html,/<style data-mos-price-semantics>/);
    assert.match(html,/<script data-mos-price-semantics>/);
    assert.doesNotMatch(readFileSync(join(dir,'frontend-studio','jarvis','sources',t.id+'.txt'),'utf8'),/data-mos-price-semantics/);
   }else assert.doesNotMatch(html,/data-mos-price-semantics/);
   const before=engine.templates.get(t.id), after=parseTemplate(t.id,html);
   assert.deepEqual([...after.sections.keys()],[...before.sections.keys()],t.id+' all original sections');
   assert.equal(after.runtime,before.runtime,t.id+' native animation runtime');
   assert.deepEqual([...after.parts], [...before.parts], t.id+' all CSS blocks identical');
   for(const [anchor,section] of before.sections){assert.deepEqual(tags(after.sections.get(anchor).markup),tags(section.markup),t.id+'#'+anchor+' structural equality');count++}
   assert.match(html,/Fictional website concept/);assert.match(html,/noindex, nofollow/);assert.match(html,/form-action 'none'/);
   assert.doesNotMatch(html,/<a\b[^>]*href="(?:tel|mailto):/);
   assert.match(html,/data-8b-credit/);
   const report=JSON.parse(readFileSync(join(dir,'design-engine','branchen',t.id,'fragebogen.json'),'utf8'));
   assert.ok(report.texts.changed>=30);assert.ok(report.texts.reviewed>100);
   assert.equal(report.sections.length,t.sections.length);
  }
  assert.equal(count,engine.registry.templates.reduce((n,t)=>n+t.sections.length,0));
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('editorial patch refuses a changed original rather than silently remapping text slots',()=>{
 const source=readFileSync(new URL('../vendor/templates/undertone/index.html',import.meta.url),'utf8');
 assert.throws(()=>reviewNative('undertone',source.replaceAll('We start with the grey','Unexpected new text')),/source changed/);
 assert.match(reviewNative('undertone',source).html,/Colour that suits you/);
});
