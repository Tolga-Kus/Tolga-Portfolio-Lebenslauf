import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTemplate, textNodes, decode } from './template.mjs';
import { nativeDraftPreview } from './native-draft.mjs';
import { nativeDraftSlots } from './native-draft-slots.mjs';

const registry=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url),'utf8'));
const sourceFor=t=>readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8');
const draft={topic_title:'Kundenprojekt',hero:{headline:'Individuelle Beratung aus Celle',subheadline:'Gemeinsam planen wir Ihr nächstes Projekt.'},problem:'Problem',solution:'Lösung',benefits:['Vorteil'],how_it_works:['Schritt'],faq:[{question:'Frage?',answer:'Antwort'}],cta:'Kontakt aufnehmen'};
const tags=markup=>textNodes(markup).filter(n=>n.tag).map(n=>n.tag
  .replace(/\shref="[^"]*"/g,' href=""')
  .replace(/\sdata-sent="[^"]*"/g,' data-sent=""')
  .replace(/\/design-engine\/templates\/[\w-]+\/img\//g,'img/'));
const text=section=>textNodes(section.markup).filter(n=>n.slot).map(n=>decode(n.text)).join(' ');
test('all twelve native draft previews keep every original section, tag, motion and CSS block',()=>{
  let total=0;
  for(const t of registry.templates){
    const source=sourceFor(t),before=parseTemplate(t.id,source);
    const {html,report}=nativeDraftPreview(draft,registry,source,t.id);
    const after=parseTemplate(t.id,html);
    assert.deepEqual([...after.sections.keys()],[...before.sections.keys()],t.id);
    assert.equal(after.runtime,before.runtime,t.id);
    assert.deepEqual([...after.parts], [...before.parts].map(([key,part])=>[key,{...part,css:part.css.replaceAll('../../fonts/','/design-engine/fonts/').replace(/(?<=["'\s(,])img\//g,'/design-engine/templates/'+t.id+'/img/')}]),t.id);
    for(const [anchor,section] of before.sections){assert.deepEqual(tags(after.sections.get(anchor).markup),tags(section.markup),t.id+'#'+anchor);total++;}
    const plain=[...after.sections.values()].map(text).join(' ');
    assert.ok(plain.includes(draft.hero.headline),t.id+' headline');
    assert.ok(plain.includes(draft.hero.subheadline),t.id+' subheadline');
    assert.ok(plain.includes(draft.cta),t.id+' cta');
    assert.match(html,/form-action 'none'/);
    assert.match(html,/connect-src 'none'/);
    assert.match(html,/noindex, nofollow/);
    assert.doesNotMatch(html,/<a\b[^>]*href="(?:tel|mailto):/);
    assert.equal(report.publishable,false);
    assert.equal(report.sampleContentRemaining,true);
  }
  assert.equal(total,147);
});
test('native customer content fails closed on changed source or invalid input',()=>{
  const t=registry.templates.find(t=>t.id==='undertone'),source=sourceFor(t);
  const old=nativeDraftSlots.undertone.opening[1][0];
  assert.throws(()=>nativeDraftPreview(draft,registry,source.replaceAll(old,'Different source'),'undertone'),/source changed/);
  assert.throws(()=>nativeDraftPreview({...draft,cta:'<script>'},registry,source,'undertone'));
  const r=nativeDraftPreview({...draft,cta:'A & B "$&"'},registry,source,'undertone');
  assert.match(r.html,/A &amp; B &quot;\$&amp;&quot;/);
});
