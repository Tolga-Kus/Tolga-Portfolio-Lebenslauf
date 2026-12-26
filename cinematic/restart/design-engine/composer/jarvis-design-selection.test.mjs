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
test('all twelve choices retain the licensed design source and draft content without actionable demo forms',()=>{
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

test('edits update only the requested display field, preserve original data, and reject unsafe instructions', async () => {
  const { editPreview } = await import('./jarvis-design-selection.mjs');
  const before = JSON.stringify(base);
  const edit = text => editPreview(base, text, registry, 'murmur');
  assert.equal(edit('Ändere die Überschrift auf „Zeit für Neues“').draft.hero.headline, 'Zeit für Neues');
  assert.equal(edit('Unterzeile: Aus Celle').draft.hero.subheadline, 'Aus Celle');
  assert.equal(edit('Button: Jetzt anfragen').draft.cta, 'Jetzt anfragen');
  assert.equal(edit('Vorteil 1: Vor Ort').draft.benefits[0], 'Vor Ort');
  assert.equal(edit('Wechsle das Design zu Undertone').preferred, 'undertone');
  assert.equal(edit('Vorlage: automatisch').preferred, 'auto');
  for (const bad of ['Vorteil 6: Lücke', 'Veröffentlichen', 'Design: https://example.com', 'Titel: <img>', 'Button: ' + 'x'.repeat(41)]) {
    assert.throws(() => edit(bad));
  }
  assert.equal(JSON.stringify(base), before);
});

test('branch concepts use their own theme and industry-specific content rather than foreign funnel sections',()=>{
 const cases={undertone:'Schnitt & Styling',ashlar:'Bau- und Handwerksleistungen',sillage:'Kreativleistungen',onda:'Designleistungen',murmur:'Softwarefunktionen',fellgate:'Rechtsgebiete',hwaro:'Speisen & Getränke',glaze:'Nageldesign & Maniküre',pipit:'Therapieangebote',footnote:'Behandlungsangebote',merge:'Führerscheinklassen','two-buckets':'Fahrzeugpflege'};
 for(const [id,title] of Object.entries(cases)){
  const d={...base,topic_title:topics[id]};
  const {html,report}=mixedPreview(d,registry,new Map([[id,templates.get(id)]]),id);
  assert.ok(report.sections.every(s=>s.key.startsWith(id+'#')),id+' contains foreign template sections');
  assert.ok(html.includes(title.replaceAll('&','&amp;')),id+' lacks branch-specific heading');
  assert.doesNotMatch(html,/>Noch offen<|>Weitere Frage offen<|>Vorteil \d+<|>Ihre Vorteile<|>—</,id);
  assert.match(html,/Zeit sparen/);assert.match(html,/Prozesse erfassen/);assert.match(html,/Für wen\?/);
 }
});
test('missing optional entries disappear and a customer draft never passes the live gate', async()=>{
 const {render}=await import('./render.mjs');
 const d={...base,topic_title:'Restaurant',benefits:[],how_it_works:[],faq:[],problem:null,solution:null};
 const brief=mixedBrief(d,registry,templates,'hwaro');
 const {html}=mixedPreview(d,registry,templates,'hwaro');
 assert.doesNotMatch(html,/>Noch offen<|>Weitere Frage offen<|>Schritt \d+<|>—</);
 assert.doesNotMatch(html,/<details\b/);
 assert.throws(()=>render({...brief,mode:'live'},registry,templates),/live.*not ready|Entwurf.*Freigabe/);
});

test('all native preview fonts embed with bounded parallelism and reuse successful same-site loads', async()=>{
 const {createPreviewFontEmbedder}=await import('../studio/preview-fonts.mjs');
 const calls=new Map();let active=0,peak=0;
 const embed=createPreviewFontEmbedder(async url=>{
   calls.set(url,(calls.get(url)||0)+1);active++;peak=Math.max(peak,active);
   await new Promise(resolve=>setImmediate(resolve));active--;
   return 'data:font/woff2;base64,d09GMg==';
 });
 const origin='https://maschine-os-portfolio-preview.onrender.com/design-engine/';
 const fonts=new Set();
 for(const {id} of registry.templates){
   const {html}=mixedPreview(base,registry,templates,id,origin);
   const urls=html.match(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g)||[];
   urls.forEach(url=>fonts.add(url));
   const result=await embed(html);
   assert.equal(result,html.replace(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g,'data:font/woff2;base64,d09GMg=='),id);
 }
 assert(fonts.size>90);
 assert.equal(calls.size,fonts.size);
 assert([...calls.values()].every(n=>n===1));
 assert(peak>1 && peak<=6, 'bounded parallel font loading');
});

test('preview font loading retries a failed asset without fetching unpinned addresses', async()=>{
 const {createPreviewFontEmbedder}=await import('../studio/preview-fonts.mjs');
 const origin='https://maschine-os-portfolio-preview.onrender.com/design-engine/fonts/';
 let attempts=0;const embed=createPreviewFontEmbedder(async url=>{
   assert.equal(url,origin+'known.woff2');
   if(++attempts===1)throw Error('fixture failure');
   return 'data:font/woff2;base64,d09GMg==';
 });
 await assert.rejects(embed(origin+'known.woff2'),/fixture failure/);
 const foreign='https://example.com/font.woff2';
 assert.equal(await embed(origin+'known.woff2 '+foreign),'data:font/woff2;base64,d09GMg== '+foreign);
 assert.equal(attempts,2);
});
