import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseTemplate } from './template.mjs';
import { matchDesign, mixedBrief, mixedPreview } from './jarvis-design-selection.mjs';
const registry=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url),'utf8'));
const templates=new Map(registry.templates.map(t=>[t.id,parseTemplate(t.id,readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8'))]));
const base={topic_title:'MASCHINE OS',hero:{headline:'Automatisierung für Unternehmen',subheadline:'Ihre Abläufe klar organisieren'},problem:'Viele manuelle Schritte',solution:'Abläufe zentral planen',benefits:['Zeit sparen','Übersicht behalten'],how_it_works:['Prozesse erfassen','Entwurf prüfen'],faq:[{question:'Für wen?',answer:'Für Unternehmen.'}],cta:'Projekt besprechen'};
const topics={undertone:'Friseursalon Haarschnitt',ashlar:'Bauunternehmen Handwerk',sillage:'Kreativagentur Branding',onda:'Designstudio Webdesign',murmur:'MASCHINE OS KI-Automatisierung',fellgate:'Kanzlei Rechtsanwälte',hwaro:'Restaurant Gastronomie',glaze:'Nagelstudio Maniküre',pipit:'Logopädie Sprachtherapie',footnote:'Podologie Fußpflege',merge:'Fahrschule Führerschein', 'two-buckets':'Autopflege Fahrzeugaufbereitung'};
test('all twelve existing template ids resolve from a matching German industry brief',()=>{
 for(const [id,topic] of Object.entries(topics))assert.equal(matchDesign({...base,topic_title:topic},registry).id,id,topic);
 assert.equal(matchDesign(base,registry).id,'murmur');
 assert.equal(matchDesign({...base,topic_title:'Buchdienst'},registry,'onda').id,'onda');
 assert.throws(()=>matchDesign(base,registry,'not-installed'));
});
test('all twelve choices render the actual licensed template and shared funnel sections, keeping full source content and deleting actionable demo forms',()=>{
 for(const t of registry.templates){
   const d={...base,topic_title:topics[t.id]};
   const b=mixedBrief(d,registry,templates,t.id);
   assert.equal(b.base,t.id);
   assert.equal(b.mode,'demo');
   const {html,report}=mixedPreview(d,registry,templates,t.id);
   assert.equal(report.base,t.id);
   assert.ok(report.sections.some(s=>s.role==='hook'&&s.key.startsWith(t.id+'#')));
   assert.ok(report.sections.some(s=>s.role==='kontakt'));
   for(const s of ['Automatisierung für Unternehmen','Ihre Abläufe klar organisieren','Viele manuelle Schritte','Abläufe zentral planen','Zeit sparen','Prozesse erfassen','Für wen?','Projekt besprechen'])assert.ok(html.includes(s),t.id+': '+s);
   assert.ok(html.includes('noindex, nofollow'));
   assert.ok(html.includes('8B'));
   assert.doesNotMatch(html,/<form\b|href="(?:tel:|mailto:)/i,t.id);
 }
});
