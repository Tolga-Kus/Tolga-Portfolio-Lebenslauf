import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createNativeCustomerBrief,assessNativeCustomerBrief} from './native-customer-brief.mjs';
import {nativeDraftPreview} from './native-draft.mjs';
const registry=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url)));
const draft={topic_title:'Kundenprojekt',hero:{headline:'Individuelle Beratung aus Celle',subheadline:'Gemeinsam planen wir Ihr nächstes Projekt.'},problem:'Problem',solution:'Lösung',benefits:['Vorteil'],how_it_works:['Schritt'],faq:[{question:'Frage?',answer:'Antwort'}],cta:'Kontakt aufnehmen'};
function brief(t){
  const source=readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8');
  return createNativeCustomerBrief(t.id,source,registry,nativeDraftPreview(draft,registry,source,t.id).customerCopy);
}
test('all original sections, fact topics, photo counts and placeholders get a source-pinned brief',()=>{
  let total=0,rows=0;
  for(const t of registry.templates){
    const b=brief(t);total+=b.sections.length;rows+=b.rows.length;
    assert.equal(b.sections.length,t.sections.length);
    assert.equal(b.rows.filter(r=>r.kind==='fact').length,t.facts.length);
    assert.equal(b.rows.filter(r=>r.kind==='media').length,t.sections.reduce((n,s)=>n+s.photos,0));
    assert.equal(b.rows.filter(r=>r.kind==='placeholder').length,t.sections.reduce((n,s)=>n+s.placeholders.length,0));
    assert.ok(b.rows.some(r=>r.proposal===draft.hero.headline||r.proposal?.includes(draft.hero.subheadline)));
    const a=assessNativeCustomerBrief(JSON.parse(JSON.stringify(b)),b);
    assert.equal(a.publishable,false);assert.equal(a.verification,'not_performed');
    assert.ok(Object.values(a.counts).every(c=>c.evidenceDeclared===0));
  }
  assert.equal(total,147);assert.ok(rows>147);
});
test('import counts declared evidence but cannot verify or authorize publication',()=>{
  const b=brief(registry.templates[0]), input=structuredClone(b);
  const fact=input.rows.find(r=>r.kind==='fact');
  fact.value='Beispielangabe';fact.evidence={kind:'owner_statement',reference:'Kundenbrief, Abschnitt 1'};
  const a=assessNativeCustomerBrief(input,b);
  assert.equal(a.counts.fact.evidenceDeclared,1);assert.equal(a.publishable,false);
  input.publishable=true;assert.throws(()=>assessNativeCustomerBrief(input,b));
});
test('brief validation rejects tampering, duplicated, stale and unsafe slot data',()=>{
  const b=brief(registry.templates[0]);
  for(const mutate of [
    x=>x.source='stale',
    x=>x.rows[1]=x.rows[0],
    x=>x.rows.pop(),
    x=>x.rows.find(r=>r.kind==='text').expected='Changed',
    x=>x.rows.find(r=>r.kind==='text').value='<script>',
    x=>x.rows.find(r=>r.kind==='text').value='x'.repeat(5000),
    x=>{const r=x.rows.find(r=>r.kind==='fact');r.value='Claim';r.evidence={kind:'source_url',reference:'javascript:alert(1)'}},
  ]){const x=structuredClone(b);mutate(x);assert.throws(()=>assessNativeCustomerBrief(x,b))}
});
test('filled text is rendered into all twelve original layouts, while safety and publication remain locked',()=>{
  for(const t of registry.templates){
    const source=readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8');
    const before=nativeDraftPreview(draft,registry,source,t.id);
    const input=structuredClone(before.baseline);
    const row=input.rows.find(r=>r.kind==='text'&&r.proposal&&r.maxChars>=25);
    assert.ok(row,t.id);row.value='Kundenwunsch & Beratung';
    const result=nativeDraftPreview(draft,registry,source,t.id,'/design-engine/',input);
    assert.match(result.html,/Kundenwunsch &amp; Beratung/,t.id);
    assert.equal(result.report.briefApplied,1);assert.equal(result.report.publishable,false);
    assert.match(result.html,/form-action 'none'/);
    const locked=input.rows.find(r=>r.kind==='design_locked');
    assert.ok(locked);locked.value='Edit';
    assert.throws(()=>nativeDraftPreview(draft,registry,source,t.id,'/design-engine/',input),/gesperrt/);
  }
});
test('reordered JSON object keys do not invalidate an otherwise identical brief',()=>{
  const b=brief(registry.templates[0]);
  const input=JSON.parse(JSON.stringify(b, function(key,value){
    return value&&typeof value==='object'&&!Array.isArray(value)?Object.fromEntries(Object.entries(value).reverse()):value;
  }));
  assert.equal(assessNativeCustomerBrief(input,b).publishable,false);
});
