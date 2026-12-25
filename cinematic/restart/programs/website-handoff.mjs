// MASCHINE OS draft handoff mappings for the two website programs (landing_page.draft.generate).
import {landingDraftInput} from './mos-handoff.mjs';
import {SECTION_CATALOG} from './sections-studio.mjs';
const MAX_SECTIONS=60;
const str=(v,max)=>typeof v==='string'&&v.length<=max&&!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(v);
// Persisted Sections-Studio project: known catalog IDs, bounded texts, hex colour.
export function validateSectionsProject(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||v.version!==1||!/^#[0-9a-f]{6}$/i.test(v.color)||!Array.isArray(v.sections)||v.sections.length<1||v.sections.length>MAX_SECTIONS)throw Error('Projekt ungültig.');
 const ids=new Set(SECTION_CATALOG.map(s=>s.id));
 return {version:1,color:v.color,sections:v.sections.map(s=>{
  if(!s||typeof s!=='object'||!ids.has(s.id)||!str(s.key,80)||!['title','body','detail','cta'].every(k=>str(s[k],2000)))throw Error('Abschnitt ungültig.');
  return {id:s.id,key:s.key,title:s.title,body:s.body,detail:s.detail,cta:s.cta};
 })};
}
export function sectionsHandoff(project){
 const p=validateSectionsProject(project),s=p.sections;
 const body=s.map(x=>x.body).filter(Boolean);
 return {goal:'Landingpage-Entwurf aus '+s.length+' Abschnitten des Abschnitt-Baukastens vorbereiten (nur Entwurf, keine Veröffentlichung).',input:{
  landingDraft:landingDraftInput({topic:s[0].title,problem:body[0]||'',solution:body.slice(1,4).join(' '),offer:(s.find(x=>/preis|price|angebot|offer/i.test(x.id))||{}).body||'',benefits:s.slice(1,6).map(x=>x.title),pageGoal:'lead'}),
  structure:s.map(x=>({section:x.id,title:x.title.slice(0,180),cta:x.cta.slice(0,80)})),accentColor:p.color}};
}
export function websiteBuilderHandoff(page){
 if(!page||typeof page!=='object')throw Error('Bitte zuerst den HTML-Entwurf erzeugen.');
 return {goal:'Landingpage-Entwurf für „'+String(page.brand).slice(0,80)+'“ aus dem Webseiten-Builder vorbereiten (nur Entwurf, keine Veröffentlichung).',input:{
  landingDraft:landingDraftInput({topic:page.headline||page.brand,audience:page.audience,problem:page.problem,solution:page.solution,offer:page.offer,benefits:page.benefits,pageGoal:'lead'}),
  design:{brand:String(page.brand).slice(0,120),theme:page.theme,layout:page.layout,cta:String(page.cta).slice(0,120)}}};
}
