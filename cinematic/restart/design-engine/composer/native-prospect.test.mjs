import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parseTemplate, textNodes } from './template.mjs';
import { reviewNative } from './native-review.mjs';
import { NATIVE_PROSPECT_SLOTS, NATIVE_PROSPECT_NOTICE, renderNativeProspect, describeNativeProspectCoverage, validateNativeProspectCoverage } from './native-prospect.mjs';
import { installNativeProspectSample } from '../install.mjs';
const registry=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url),'utf8'));
const getSource=t=>readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8');
const normalizeTags=m=>textNodes(m).filter(n=>n.tag).map(n=>n.tag
  .replace(/\balt="[^"]*"/g,'alt=""').replace(/\bautocomplete="[^"]*"/g,'autocomplete=""')
  .replace(/\svalue="[^"]*"/g,'').replace(/\sreadonly/g,''));
test('all twelve native prospects retain every section, original CSS, runtime, media and motion',()=>{
 assert.deepEqual(Object.keys(NATIVE_PROSPECT_SLOTS).sort(),registry.templates.map(t=>t.id).sort());
 let total=0;
 for(const t of registry.templates){
  const source=getSource(t),base=reviewNative(t.id,source).html,html=renderNativeProspect(t.id,source,{sampleName:'Muster Studio Nord'}).html;
  const before=parseTemplate(t.id,source),reference=parseTemplate(t.id,base),after=parseTemplate(t.id,html);
  assert.deepEqual([...after.sections.keys()],[...before.sections.keys()],t.id);
  assert.deepEqual([...after.parts],[...before.parts],t.id+' exact CSS');
  assert.equal(after.runtime,before.runtime,t.id+' native runtime');
  for(const [a,sec] of reference.sections){assert.deepEqual(normalizeTags(after.sections.get(a).markup),normalizeTags(sec.markup),t.id+'#'+a);total++;}
  assert.ok(html.includes('Muster Studio Nord'));assert.ok(html.includes(NATIVE_PROSPECT_NOTICE));
  assert.match(html,/noindex, nofollow, noarchive/);assert.match(html,/form-action 'none'; connect-src 'none'/);
  assert.doesNotMatch(html,/<a\b[^>]*href="(?:tel|mailto):/);
 }
 assert.equal(total,147);
});
test('coverage contract requires every original text position (including locked labels) and every listed attribute',()=>{
 let sections=0,text=0,attrs=0;
 for(const t of registry.templates){
  const source=getSource(t),inventory=describeNativeProspectCoverage(t.id,source);
  const review={template:t.id,sections:Object.fromEntries(Object.entries(inventory.sections).map(([k,v])=>[k,{
   text:v.text.map(expected=>({expected,replacement:expected||'Sample'})),
   attributes:v.attributes.map(x=>({...x,replacement:x.expected}))
  }]))};
  assert.equal(validateNativeProspectCoverage(t.id,source,review),true); 
  for(const v of Object.values(inventory.sections)){sections++;text+=v.text.length;attrs+=v.attributes.length;}
  const first=Object.keys(review.sections)[0];const missed=structuredClone(review);missed.sections[first].text.pop();assert.throws(()=>validateNativeProspectCoverage(t.id,source,missed),/Incomplete/);
  const wrong=structuredClone(review);wrong.sections[first].attributes[0].expected='changed';assert.throws(()=>validateNativeProspectCoverage(t.id,source,wrong),/mismatch/);
  const extra=structuredClone(review);extra.sections[first].text.push({expected:'new',replacement:'new'});assert.throws(()=>validateNativeProspectCoverage(t.id,source,extra),/Incomplete/);
 }
 assert.equal(sections,147);assert.equal(text,2695);assert.equal(attrs,1688);
});
test('full salon sample is installed unlisted with safe static form, no unsupported names, price or opening claims',()=>{
 const source=getSource(registry.templates[0]),dir=mkdtempSync(join(tmpdir(),'mos-native-salon-'));
 try{
 const html=installNativeProspectSample(dir);
 assert.equal(readFileSync(join(dir,'design-engine/branchen/muster-studio-nord/index.html'),'utf8'),html);
 assert.match(html,/Muster Studio Nord/);assert.match(html,/<p class="m-text-2 footer__mark" aria-hidden="true" style="--len:9">Studio N\.<\/p>/);assert.match(html,/On enquiry/);
 for(const sec of parseTemplate('undertone',html).sections.values())assert.doesNotMatch(sec.markup,/£\d|10am – 7pm|Book with Ama|Book with Jess|Book with Theo|Book with Dez/);
 assert.match(html,/Illustrative stock portrait/);assert.match(html,/value="Musterperson" readonly/);assert.match(html,/value="test@example.invalid" readonly/);
 assert.match(html,/data-mos-preview-safety/);assert.match(html,/Run local test/);
 assert.throws(()=>renderNativeProspect('undertone',source,{sampleName:'Real Company'}),/fictional/);
 assert.throws(()=>renderNativeProspect('undertone',source,{sampleName:'Muster Studio Nord',price:1}),/fictional/);
 assert.throws(()=>renderNativeProspect('undertone',source.replace('Every head carries an undertone','Changed'),{sampleName:'Muster Studio Nord'}),/source changed/);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
