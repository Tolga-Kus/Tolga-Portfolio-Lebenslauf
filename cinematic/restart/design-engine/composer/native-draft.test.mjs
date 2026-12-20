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
test('body text projection uses real draft content in every template and exposes unfilled fields',()=>{
  const rich={...draft,problem:'Unklare Abläufe erschweren den Alltag.',solution:'Wir planen gemeinsam die passenden Leistungen.',benefits:['Klare Informationen','Persönliche Beratung'],how_it_works:['Projekt besprechen','Entwurf überprüfen'],faq:[{question:'Wie beginnt das Projekt?',answer:'Wir besprechen zunächst die Anforderungen.'}]};
  for(const t of registry.templates){
    const {html,report}=nativeDraftPreview(rich,registry,sourceFor(t),t.id);
    const plain=[...parseTemplate(t.id,html).sections.values()].map(text).join(' ');
    assert.ok(plain.includes(rich.solution),t.id+' solution');
    assert.ok(plain.includes(rich.benefits[0]),t.id+' benefit');
    assert.ok(report.bodyContent.mapped.includes('solution'),t.id+' coverage');
    assert.equal(report.bodyContent.mapped.length+report.bodyContent.unmapped.length,report.bodyContent.total,t.id);
    if(report.bodyContent.mapped.includes('faq.0.question')){
      assert.ok(report.bodyContent.mapped.includes('faq.0.answer'),t.id+' pair');
      assert.ok(plain.includes(rich.faq[0].question)&&plain.includes(rich.faq[0].answer),t.id+' FAQ');
    }
    assert.equal(report.publishable,false);
  }
});
test('oversized facts stay unassigned and FAQ pairs never mix customer and demo text',()=>{
  const t=registry.templates.find(t=>t.id==='glaze');
  const d={...draft,solution:'s'.repeat(700),faq:[{question:'Unverwechselbare neue Frage?',answer:'a'.repeat(590)}]};
  const {html,report}=nativeDraftPreview(d,registry,sourceFor(t),t.id);
  assert.ok(report.bodyContent.unmapped.includes('solution'));
  assert.ok(report.bodyContent.unmapped.includes('faq.0.question'));
  assert.ok(report.bodyContent.unmapped.includes('faq.0.answer'));
  assert.doesNotMatch(html,/Unverwechselbare neue Frage/);
  assert.doesNotMatch(html,/s{700}/);
});
test('Murmur supports five benefits, three steps and six complete FAQ pairs without changing original layout',()=>{
  const t=registry.templates.find(t=>t.id==='murmur');
  const d={...draft,benefits:Array.from({length:5},(_,i)=>'Individueller Vorteil Nr. '+(i+1)),
    how_it_works:Array.from({length:3},(_,i)=>'Individueller Schritt Nr. '+(i+1)),
    faq:Array.from({length:6},(_,i)=>({question:'Wichtige Frage Nr. '+(i+1)+'?',answer:'Individuelle Antwort Nr. '+(i+1)}))};
  const {html,report}=nativeDraftPreview(d,registry,sourceFor(t),t.id);
  for(const key of ['benefits.4','how_it_works.2','faq.4.question','faq.4.answer','faq.5.question','faq.5.answer'])assert.ok(report.bodyContent.mapped.includes(key),key);
  assert.match(html,/Individuelle Antwort Nr. 6/);
  assert.equal(report.publishable,false);
});
