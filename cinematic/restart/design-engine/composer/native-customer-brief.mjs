// A source-pinned, complete content inventory, not an authorization to publish.
import { nativePhotoSlots } from './native-media.mjs';
import { nativeDraftSlots } from './native-draft-slots.mjs';
import { copy } from './native-copy.mjs';
import { sectionMarkup, textNodes, decode } from './template.mjs';

const schema='mos.native-customer-brief.v1';
const globalChecks=['Unternehmen und Markenrechte','Kontaktdaten und Formularziel','Impressum und Datenschutz','Medienrechte und Personenfreigaben','SEO und Metadaten','Mobile Layout-, Animations- und Funktionstests','Authentifizierte Owner-Freigabe'];
const row=(id,kind,details)=>({id,kind,...details,value:null,evidence:null});
export function createNativeCustomerBrief(templateId,source,registry,customerCopy={}) {
  const template=registry.templates.find(t=>t.id===templateId);
  if(!template||!copy[templateId])throw Error('Unbekannte Vorlage');
  const sections=sectionMarkup(source);
  if(JSON.stringify([...sections.keys()])!==JSON.stringify(template.sections.map(s=>s.anchor)))throw Error('Vorlagenabschnitte geändert');
  const rows=[];
  for(const s of template.sections){
    const original=sections.get(s.anchor);
    if(original.id!==s.id)throw Error('Vorlagenabschnitt geändert');
    let index=0;
    for(const node of textNodes(original.markup)){
      if(!node.slot)continue;
      const expected=decode(node.text), n=++index;
      const reviewed=copy[templateId][s.anchor]?.[n], proposal=customerCopy[s.anchor]?.[n];
      for(const binding of [reviewed,proposal])if(binding&&binding[0]!==expected)throw Error('Originaltext geändert (source changed): '+s.anchor+'#'+n);
      // Credits and tiny motion fragments retain their exact appearance; review them separately.
      const locked=expected.length<=1||/^(8B|Design:)$/i.test(expected)||nativeDraftSlots[templateId]?.[s.anchor]?.[n]?.[1]==='notice';
      rows.push(row('text:'+s.anchor+':'+n,locked?'design_locked':'text',{
        anchor:s.anchor,role:s.role,index:n,expected,sample:reviewed?.[1]??expected,
        proposal:proposal?.[1]??null, maxChars:Math.max(expected.length,Math.min(700,Math.max(32,Math.ceil(expected.length*1.4))))
      }));
    }
    const photos=nativePhotoSlots(original.markup);
    if(photos.length!==s.photos)throw Error('Bildinventar geändert: '+s.anchor);
    for(const photo of photos)rows.push(row('photo:'+s.anchor+':'+photo.index,'media',{anchor:s.anchor,...photo}));
    for(const p of s.placeholders)rows.push(row('placeholder:'+s.anchor+':'+p,'placeholder',{anchor:s.anchor,topic:p}));
  }
  template.facts.forEach((f,i)=>rows.push(row('fact:'+i,'fact',{topic:f.topic,scope:f.scope})));
  globalChecks.forEach((topic,i)=>rows.push(row('check:'+i,'check',{topic})));
  if(new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Doppelte Briefing-Einträge');
  return {schema,templateId,source:template.source.commit,sections:template.sections.map(s=>({anchor:s.anchor,role:s.role})),rows,publishable:false};
}
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const same=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const plain=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
function evidenceOK(e){
  if(!e||!plain(e.reference,1000))return false;
  if(e.kind==='owner_statement')return true;
  if(e.kind!=='source_url')return false;
  try{const u=new URL(e.reference);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}
}
// Compare with a fresh locally built manifest, never trust submitted IDs, limits or status.
export function assessNativeCustomerBrief(input,baseline) {
  if(!input||input.schema!==schema||input.templateId!==baseline.templateId||input.source!==baseline.source||input.publishable!==false||
    !same(input.sections,baseline.sections)||!Array.isArray(input.rows)||input.rows.length!==baseline.rows.length)throw Error('Briefing passt nicht zur aktuellen Vorlage');
  const found=new Map(input.rows.map(r=>[r?.id,r]));
  if(found.size!==baseline.rows.length)throw Error('Doppelte Briefing-Einträge');
  const counts={};
  for(const expected of baseline.rows){
    const actual=found.get(expected.id);
    if(!actual)throw Error('Fehlender Eintrag: '+expected.id);
    const {value,evidence,...identity}=actual;
    const {value:_v,evidence:_e,...pinned}=expected;
    if(!same(identity,pinned))throw Error('Briefing-Struktur verändert: '+expected.id);
    const c=counts[expected.kind]??={total:0,draft:0,evidenceDeclared:0,open:0};
    c.total++;
    if(expected.kind==='design_locked'){
      if(value!==null||evidence!==null)throw Error('Design-Slot ist gesperrt: '+expected.id);
      continue;
    }
    if(value!==null&&!plain(value,expected.maxChars??2000))throw Error('Ungültiger Inhalt: '+expected.id);
    if(evidence!==null&&(!value||!evidenceOK(evidence)))throw Error('Ungültiger Nachweis: '+expected.id);
    if(value&&evidence)c.evidenceDeclared++;
    else if(value||expected.proposal)c.draft++;
    else c.open++;
  }
  return {counts,publishable:false,verification:'not_performed',blockers:['Nachweise nicht serverseitig geprüft','Keine authentifizierte Veröffentlichungsfreigabe']};
}

// Apply only source-pinned, validated plain text. All facts, media and contact
// records stay as review inputs; they never become URLs, DOM, or publish flags.
export function projectNativeCustomerBrief(input,baseline) {
  const assessment=assessNativeCustomerBrief(input,baseline);
  const rows=new Map(input.rows.map(r=>[r.id,r]));
  const bindings=Object.create(null);
  let applied=0;
  for(const entry of baseline.rows){
    const submitted=rows.get(entry.id);
    if(entry.kind!=='text'||submitted.value===null)continue;
    (bindings[entry.anchor]??=Object.create(null))[entry.index]=[entry.expected,submitted.value];
    applied++;
  }
  return {bindings,applied,assessment};
}
