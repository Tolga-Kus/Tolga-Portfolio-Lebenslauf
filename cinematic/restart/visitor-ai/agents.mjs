// Public, deterministic local task runner. No private Jarvis access, external actions or AI-agent claims.
import {searchKnowledge,safePath} from './knowledge.mjs';
export const roles=Object.freeze([
 {id:'research',name:'Wissensrecherche',description:'Relevante öffentliche Portfolio-Einträge ermitteln.'},
 {id:'planning',name:'Prozessplanung',description:'Projektbrief und konkrete Prüfschritte erstellen.'},
 {id:'review',name:'Qualitätsprüfung',description:'Vollständigkeit und Grenzen des lokalen Ergebnisses prüfen.'}
]);
const paths=Object.freeze({logistik:'/business/logistik.html',office:'/business/office.html',sales:'/business/sales.html',shop:'/business/shop.html',social:'/business/social.html',web:'/business/web.html',dev:'/business/dev.html',automation:'/business/automation.html',production:'/business/production.html',control:'/business/control.html'});
const clean=(value,max=800)=>String(value??'').trim().slice(0,max);
export function createJob(input,{id=crypto.randomUUID(),now=new Date().toISOString()}={}){
 const goal=clean(input.goal),scope=clean(input.scope,160),acceptance=clean(input.acceptance,500),area=clean(input.area,40);
 if(goal.length<10||!scope||!acceptance||!Object.hasOwn(paths,area))throw Error('Auftrag, Datenumfang, Bereich und Abnahmekriterium angeben.');
 return {id,goal,scope,acceptance,area,status:'draft',next:0,results:[],events:[{at:now,action:'draft'}]};
}
function event(job,action,now){return {...job,events:[...job.events,{at:now,action}]}}
export function approve(job,now=new Date().toISOString()){
 if(job.status!=='draft')throw Error('Nur Entwürfe können freigegeben werden.');
 return event({...job,status:'approved'},'approved',now);
}
export function cancelJob(job,now=new Date().toISOString()){
 if(!['draft','approved','running'].includes(job.status))throw Error('Auftrag kann nicht mehr abgebrochen werden.');
 return event({...job,status:'cancelled'},'cancelled',now);
}
export function stepJob(job,records,now=new Date().toISOString()){
 if(!['approved','running'].includes(job.status)||job.next!==job.results.length||job.next>=roles.length)throw Error('Keine freigegebene nächste Aufgabe.');
 const id=roles[job.next].id;let result;
 if(id==='research'){
  const preferred=records.find(r=>r.path===paths[job.area]);
  const hits=[...(preferred?[preferred]:[]),...searchKnowledge(records,job.goal+' '+job.area,4)].filter((r,i,a)=>safePath(r.path)&&a.findIndex(x=>x.path===r.path)===i).slice(0,4);
  result={id,title:'Öffentliche Referenzrecherche',text:hits.length?hits.map(x=>x.title+'\n'+x.description+'\nGrenze: '+x.limit).join('\n\n'):'Keine passende öffentliche Referenz gefunden. Individuelle Analyse erforderlich.',sources:hits.map(({title,path})=>({title,path})),checks:[]};
 }else if(id==='planning'){
  const sources=job.results[0].sources;
  result={id,title:'Projektbrief und Ausführungsplan',text:['Ziel: '+job.goal,'Datenumfang: '+job.scope,'Abnahmekriterium: '+job.acceptance,'1. Ausgangsprozess mit anonymisierten Beispielen dokumentieren.','2. Verantwortlichkeiten, Schnittstellen und Datenqualität prüfen.','3. Abgegrenzten Testablauf erstellen und Fehlerfälle definieren.','4. Ergebnis gegen das Abnahmekriterium prüfen.','5. Externe Umsetzung erst nach separater Vereinbarung und Berechtigung.','Referenzen: '+(sources.map(x=>x.title).join('; ')||'Noch zu klären')].join('\n'),sources,checks:[]};
 }else{
  const checks=[
   {label:'Ziel, Umfang und Abnahmekriterium angegeben',pass:!!(job.goal&&job.scope&&job.acceptance)},
   {label:'Recherche und Projektbrief vorhanden',pass:job.results.length===2&&job.results.every(x=>typeof x.text==='string'&&x.text.length>0)},
   {label:'Interne Quellenpfade geprüft',pass:job.results.every(x=>x.sources.every(s=>safePath(s.path)))},
   {label:'Mindestens eine passende Referenz vorhanden',pass:job.results[0].sources.length>0}
  ];
  result={id,title:'Formale lokale Qualitätsprüfung',text:checks.map(c=>(c.pass?'OK: ':'OFFEN: ')+c.label).join('\n')+'\n\nKeine fachliche Abnahme, kein Kunden-Systemtest und keine externe Ausführung. Ergebnisse vor Weitergabe prüfen.',sources:[],checks};
 }
 const next=job.next+1;
 return event({...job,next,results:[...job.results,result],status:next===roles.length?'review_pending':'running'},'step:'+id,now);
}
export function acceptJob(job,now=new Date().toISOString()){
 if(job.status!=='review_pending'||job.next!==roles.length||!job.results.at(-1)?.checks?.every(x=>x.pass))throw Error('Lokale Prüfungen noch offen.');
 return event({...job,status:'accepted'},'accepted_local',now);
}
export function report(job){
 return ['MASCHINE OS – Lokales Auftragsprotokoll','ID: '+job.id,'Status: '+job.status,'Ziel: '+job.goal,'Umfang: '+job.scope,'Abnahmekriterium: '+job.acceptance,...job.results.map(r=>r.title+'\n'+r.text+'\n'+r.sources.map(s=>s.title+' '+s.path).join('\n')),'Protokoll:\n'+job.events.map(e=>e.at+' '+e.action).join('\n'),'Nur lokale Erstellung und formale Prüfung. Keine externe Aktion, keine autonome KI-Agentenausführung.'].join('\n\n');
}
export function mountAgents(root,base){
 const $=s=>root.querySelector(s),box=$('#agents'),form=$('#agent-form'),status=$('#agent-status'),out=$('#agent-results'),timeline=$('#agent-timeline'),approveBtn=$('#agent-approve'),nextBtn=$('#agent-next'),acceptBtn=$('#agent-accept'),cancelBtn=$('#agent-cancel'),download=$('#agent-download'),ask=$('#agent-ask'),reset=$('#agent-reset');
 const labels={draft:'Entwurf – Freigabe erforderlich',approved:'Freigegeben für lokale Bearbeitung',running:'Lokale Bearbeitung',review_pending:'Ergebnisse prüfen',accepted:'Lokal angenommen',cancelled:'Abgebrochen'};
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 let job=null,records=[],ready=false;
 function render(){
  const state=job?.status;
  $('#agent-progress').textContent=job?job.next+' / '+roles.length+' Schritte · '+labels[state]:'Kein Auftrag erstellt.';
  approveBtn.disabled=state!=='draft';nextBtn.disabled=!ready||!['approved','running'].includes(state);acceptBtn.disabled=state!=='review_pending'||!job?.results.at(-1)?.checks.every(x=>x.pass);cancelBtn.disabled=!['draft','approved','running'].includes(state);download.disabled=!job;ask.disabled=!job?.results.length;reset.disabled=!job;
  for(const field of form.elements)field.disabled=!!job||!ready;
  timeline.replaceChildren();out.replaceChildren();
  for(let i=0;i<roles.length;i++){const r=roles[i],item=mk('p',(job&&job.next>i?'✓ ':job&&job.next===i?'→ ':'○ ')+r.name+' · '+r.description);timeline.append(item)}
  for(const result of job?.results||[]){const card=mk('article');card.className='knowledge-card';const text=mk('p',result.text);text.style.whiteSpace='pre-wrap';card.append(mk('h3',result.title),text);for(const source of result.sources){if(!safePath(source.path))continue;const a=mk('a',source.title+' ↗');a.href=new URL(source.path.slice(1),base).href;const p=mk('p');p.append(a);card.append(p)}out.append(card)}
  $('#agent-journal').textContent=(job?.events||[]).map(e=>e.at+' · '+e.action).join('\n');
 }
 function transition(fn,message){try{job=fn(job);render();status.textContent=message}catch(e){status.textContent=e.message}}
 form.onsubmit=e=>{e.preventDefault();if(!ready||job)return;transition(()=>createJob(Object.fromEntries(new FormData(form))),'Plan erstellt. Bitte Umfang prüfen und ausdrücklich freigeben.')};
 approveBtn.onclick=()=>{if(!job||!window.confirm('Nur lokale Recherche, Planung und formale Prüfung freigeben? Es werden keine externen Aktionen ausgeführt.'))return;transition(approve,'Freigabe erfasst. Nächsten Schritt starten.')};
 nextBtn.onclick=()=>transition(j=>stepJob(j,records),'Lokaler Arbeitsschritt abgeschlossen. Ergebnis prüfen.');
 acceptBtn.onclick=()=>transition(acceptJob,'Lokales Ergebnis angenommen. Keine externe Freigabe erteilt.');
 cancelBtn.onclick=()=>transition(cancelJob,'Auftrag abgebrochen. Bisherige lokale Ergebnisse bleiben sichtbar.');
 reset.onclick=()=>{if(job&&!window.confirm('Aktuellen lokalen Auftrag und Ergebnisse verwerfen?'))return;job=null;form.reset();render();status.textContent='Neuer Auftrag.'};
 download.onclick=()=>{if(!job)return;const url=URL.createObjectURL(new Blob([report(job)],{type:'text/plain;charset=utf-8'}));const a=mk('a');a.href=url;a.download='maschine-os-auftragsprotokoll.txt';box.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 ask.onclick=()=>{if(!job?.results.length)return;root.dispatchEvent(new CustomEvent('mos-agent-ask',{detail:{question:'Prüfe diesen Projektauftrag und schlage sinnvolle nächste Schritte vor.',context:report(job).slice(0,2100)}}))};
 render();
 return {setRecords(value){records=Array.isArray(value)?value:[];ready=true;box.dataset.ready='true';render();status.textContent='Lokale Auftragsplanung bereit.'},fail(){status.textContent='Öffentlicher Katalog konnte nicht geladen werden.'}};
}
