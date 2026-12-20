import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadEngine } from './compose.mjs';
import * as installer from '../install.mjs';

test('studio cards open complete labelled industry concepts with no live contact form',()=>{
 const engine=loadEngine(),dir=mkdtempSync(join(tmpdir(),'mos-branches-'));
 try{
  assert.equal(typeof installer.buildBranchConcepts,'function');
  installer.buildBranchConcepts(dir,engine);
  const studio=installer.renderStudio(readFileSync(new URL('../studio/index.template.html',import.meta.url),'utf8'),engine.registry);
  for(const t of engine.registry.templates){
   assert.ok(studio.includes('href="../design-engine/branchen/'+t.id+'/"'),t.id+' concept missing');
   const html=readFileSync(join(dir,'design-engine','branchen',t.id,'index.html'),'utf8');
   assert.match(html,/Branchenkonzept/);assert.match(html,/noindex, nofollow/);assert.match(html,/<h1>/);
   assert.match(html,/Beispiel|Branchenentwurf/);assert.doesNotMatch(html,/<form\b|href="(?:tel|mailto):/);
   const report=JSON.parse(readFileSync(join(dir,'design-engine','branchen',t.id,'fragebogen.json'),'utf8'));
   assert.ok(report.questionnaire.facts.length>=4);assert.ok(report.sections.every(s=>s.key.startsWith(t.id+'#')));
  }
 }finally{rmSync(dir,{recursive:true,force:true})}
});
