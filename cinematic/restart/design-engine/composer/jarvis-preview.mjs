// #745: content-only Jarvis handoff into the existing, licensed browser-compatible composer.
// No model call, storage, upload, publication, pricing or contact action.
import { render } from './render.mjs';
export const CORE_ORIGIN = 'https://maschine-ui-pro.vercel.app';
const LIMIT = 30000;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const keys = (v, allowed) => object(v) && Object.keys(v).every(k => allowed.includes(k));
const text = (v,max) => typeof v === 'string' && v.trim() && v.length <= max && !/[<>]/.test(v);
const optional = (v,max) => v == null || text(v,max);
const list = (v,n,max) => Array.isArray(v) && v.length <= n && v.every(x => text(x,max));
export function validateDraft(d) {
  if (!keys(d,['topic_title','hero','problem','solution','benefits','how_it_works','faq','cta']) ||
      !text(d.topic_title,175) || !keys(d.hero,['headline','subheadline']) ||
      !text(d.hero.headline,90) || !text(d.hero.subheadline,220) ||
      !optional(d.problem,700) || !optional(d.solution,900) ||
      !list(d.benefits,6,180) || !list(d.how_it_works,5,180) ||
      !Array.isArray(d.faq) || d.faq.length>8 ||
      !d.faq.every(q=>keys(q,['question','answer']) && text(q.question,150) && text(q.answer,600)) ||
      !text(d.cta,40) || JSON.stringify(d).length>LIMIT) throw Error('Ungültiger Jarvis-Entwurf');
  return d;
}
export function projectBrief(input, registry, templates) {
  const d=validateDraft(input);
  const brief={slug:'jarvis-entwurf',mode:'demo',lang:'de',base:'murmur',
    business:{name:d.topic_title,niche:'saas'},
    sections:['murmur#noise','murmur#sources','murmur#note','murmur#faq','murmur#contact'],
    material:{prices:false,references:false,team:false},
    meta:{title:d.hero.headline,description:d.hero.subheadline},texts:{}};
  const baseline=render(brief,registry,templates);
  // No original example company copy may masquerade as real facts.
  for(const slot of baseline.report.questionnaire.texts) {
    (brief.texts[slot.section] ??= {})[slot.slot]=slot.slot.startsWith('a')?'Beispielbild – eigenes Motiv offen':'—';
  }
  const assign=(section,values)=>Object.assign(brief.texts['murmur#'+section],values);
  const b=d.benefits, steps=d.how_it_works, faq=d.faq;
  assign('navigation',{t1:'Ablauf',t2:'Vorteile',t3:'Fragen',t4:'Menü',t5:'Schließen',t6:'Ablauf',t7:'Vorteile',t8:'Fragen',t9:'Kontakt'});
  assign('noise',{t1:d.hero.headline,t2:d.hero.subheadline,t3:'Lösung entdecken',t4:'Entwurf',t5:'Prozesse',t6:'Aufgaben',t7:'Planung',t8:'Übersicht',t9:'Anforderungen',t10:'Prüfung',t11:'Abläufe',t12:'Daten',t13:'Ergebnisse',t14:'Projekt',t15:'Analyse',t16:'Umsetzung',t17:'Status',t18:'Qualität',t19:'Prioritäten',t20:'Kontrolle',t21:'Rückmeldung',t22:'Vorschau',t23:d.topic_title,t24:d.solution||'Lösung offen',t25:b[0]||'Vorteile offen',t26:b[1]||'Weitere Vorteile offen',t27:b[2]||'Weitere Vorteile offen',t28:'Prüfen',t29:'Bearbeiten',t30:'Entwurf'});
  assign('sources',{t1:'Ihre Vorteile',t2:d.problem||'Ausgangslage noch offen'});
  for(let i=0;i<5;i++){const n=3+i*3;assign('sources',{['t'+n]:i===4?b.slice(i).join(' · ')||'Noch offen':b[i]||'Noch offen',['t'+(n+1)]:'Entwurf',['t'+(n+2)]:'Vorteil '+(i+1)});}
  assign('note',{t1:'',t2:'',t3:'Vorschau',t4:'Projektablauf',t5:d.solution||'Lösung offen',t6:'So gehen wir vor',t7:steps[0]||'Schritt offen',t8:steps[1]||'Schritt offen',t9:steps[2]||'Schritt offen',t10:'Prüfen',t11:'Planen',t12:'Abstimmen',t13:'Nur ein Entwurf',t14:'So funktioniert es',t15:d.solution||'Ausarbeitung erforderlich',t16:'Schritt 1',t17:steps[0]||'Noch offen',t18:'Schritt 2',t19:steps[1]||'Noch offen',t20:'Weitere Schritte',t21:steps.slice(2).join(' · ')||'Noch offen',t22:'Leistungen und Aussagen vor Veröffentlichung prüfen.'});
  // Empty slots are invalid in the composer; visually neutral placeholders, not invented metrics.
  brief.texts['murmur#note'].t1='—'; brief.texts['murmur#note'].t2='—';
  assign('faq',{t1:'Häufige Fragen',t2:'Offene Fragen klären',t3:'vor der Freigabe.'});
  for(let i=0;i<6;i++)assign('faq',{['t'+(4+i*2)]:faq[i]?.question||'Weitere Frage offen',['t'+(5+i*2)]:i===5?faq.slice(i).map(q=>q.question+' – '+q.answer).join(' · ')||'Noch offen':faq[i]?.answer||'Noch offen'});
  assign('contact',{t1:d.cta,t2:'Kontakt',t3:'Adresse',t4:'Noch offen',t5:'Zeiten',t6:'Noch offen'});
  assign('footer',{t1:d.topic_title,t2:'Ablauf',t3:'Vorteile',t4:'Fragen',t5:'Kontakt',t6:'Entwurf · Design:',t7:'8B',t8:'Nach oben'});
  return brief;
}
export function makePreview(input, registry, templates, assetBase='/design-engine/') {
  const brief=projectBrief(input,registry,templates);
  return sanitizePreview(render(brief,registry,templates,{assetBase}));
}
export function sanitizePreview(result) {
  // Preserve trusted licensed animation runtime; remove form UI and outbound link targets.
  // Sandbox plus CSP are independent fail-closed boundaries for the preview.
  const csp=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://maschine-os-portfolio-preview.onrender.com data:; font-src https://maschine-os-portfolio-preview.onrender.com data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'">`;
  const html=result.html.replace('<head>','<head>'+csp)
    .replace(/<form\b[\s\S]*?<\/form>/gi,'<p>Kontaktformular in dieser Vorschau deaktiviert.</p>')
    .replace(/<a\b[^>]*data-8b-placeholder="(?:email|phone|social)"[^>]*>[\s\S]*?<\/a>/gi,'<span>Kontaktdaten offen</span>')
    .replace(/(<a\b[^>]*?)\shref="(?!#)([^"]*)"([^>]*>)/gi,(all,pre,url,after)=>url==='https://8b.com/'&&(pre+after).includes('data-8b-credit')?pre+' href="https://8b.com/" target="_blank" rel="noopener noreferrer"'+after:pre+after);
  return {...result,html};
}
export function receiveDraft(win, importDraft) {
  const opener=win.opener;
  if(!opener)return false;
  const receive=async event=>{
    if(event.origin!==CORE_ORIGIN||event.source!==opener||event.data?.type!=='mos.design.import.v1')return;
    win.removeEventListener('message',receive);
    let ok=false;
    try{await importDraft(validateDraft(event.data.brief));ok=true}catch{/* fail closed */}
    try{opener.postMessage({type:'mos.design.result.v1',ok},CORE_ORIGIN)}finally{win.opener=null}
  };
  win.addEventListener('message',receive);
  opener.postMessage({type:'mos.design.ready.v1'},CORE_ORIGIN);
  return true;
}

