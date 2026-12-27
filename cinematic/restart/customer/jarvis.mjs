// V74.1: deterministic, read-only tenant assistant. No model or external actions.
import {searchKnowledge,knowledgeReport} from './knowledge.mjs';
const modes=['overview','tasks','files','comms','search','knowledge'];
const labels={project:'Projekt',task:'Aufgabe',folder:'Ordner',document:'Datei',draft:'E-Mail-Entwurf (nicht versendet)',contact:'Kontakt',appointment:'Interner Termin',request:'Interne Anfrage'};
const statusLabels={open:'Offen',doing:'In Arbeit',done:'Erledigt'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function validateQuery(mode,query=''){
 if(!modes.includes(mode)||typeof query!=='string'||query.length>150||query.includes('\x00')||['search','knowledge'].includes(mode)&&!query.trim())throw Error('Bitte eine gültige Suche wählen.');
 return query.trim();
}
export async function collectContext({clients,token,tenant,mode,query=''}){
 validateQuery(mode,query);
 if(typeof token!=='string'||!token||!uuid.test(tenant||''))throw Error('Unternehmenszugang erforderlich.');
 const sources=[
  ['workspace',clients.workspace,()=>clients.workspace.list(token,tenant)],
  ['files',clients.files,()=>clients.files.list(token,tenant,null)],
  ['comms',clients.comms,()=>clients.comms.list(token,tenant)]
 ];
 const selected=mode==='tasks'?['workspace']:mode==='files'?['files']:mode==='comms'?['comms']:['workspace','files','comms'];
 return Object.fromEntries(await Promise.all(sources.filter(([key])=>selected.includes(key)).map(async([key,client,read])=>{
  if(!client)return [key,{state:'disabled',rows:[]}];
  try{
   const rows=await read();
   if(!Array.isArray(rows)||rows.length>100||rows.some(x=>x?.tenant_id!==tenant))throw Error('Ungültiger Datenzugriff.');
   // Only the minimum needed fields remain in the report context.
   const clean=rows.map(x=>({kind:x.kind,title:String(key==='files'?x.name:x.title).slice(0,150),status:key==='workspace'?x.status:null,day:key==='comms'&&x.kind==='appointment'?x.day:null}));
   return [key,{state:'ok',rows:clean}];
  }catch{return [key,{state:'unavailable',rows:[]}]} 
 })));
}
export function report(mode,query,context){
 const term=validateQuery(mode,query).toLocaleLowerCase('de');
 const lines=['Jarvis – lokale, regelbasierte Auswertung','Datenumfang: maximal 100 aktuelle Einträge je Bereich; Dateien nur im Hauptordner.'];
 const names={workspace:'Projekte und Aufgaben',files:'Dateien im Hauptordner',comms:'Kommunikation'};
 const all=[];
 for(const [key,source] of Object.entries(context)){
  if(source.state!=='ok'){lines.push(names[key]+': '+(source.state==='disabled'?'nicht freigeschaltet':'Abruf fehlgeschlagen'));continue}
  const rows=source.rows;all.push(...rows);
  if(mode==='overview'||mode==='tasks'||mode==='files'||mode==='comms'){
   lines.push(names[key]+': '+rows.length+' geladene Einträge'+(rows.length===100?' (Limit erreicht)':''));
   if(key==='workspace'){
    const tasks=rows.filter(r=>r.kind==='task');
    const projects=rows.filter(r=>r.kind==='project');
    lines.push('Projekte: '+projects.length+' · Aufgaben: '+tasks.length+' · Offen: '+tasks.filter(r=>r.status==='open').length+' · In Arbeit: '+tasks.filter(r=>r.status==='doing').length+' · Erledigt: '+tasks.filter(r=>r.status==='done').length);
    if(mode==='overview'||mode==='tasks')for(const r of tasks.filter(r=>r.status!=='done').slice(0,10))lines.push('• '+r.title+' — '+(statusLabels[r.status]||'Unbekannt'));
   }else if(key==='files'){
    lines.push('Ordner: '+rows.filter(r=>r.kind==='folder').length+' · Dokumente: '+rows.filter(r=>r.kind==='document').length);
    if(mode==='files')for(const r of rows.slice(0,20))lines.push('• '+(labels[r.kind]||'Eintrag')+': '+r.title);
   }else{
    for(const kind of ['draft','contact','appointment','request'])lines.push(labels[kind]+': '+rows.filter(r=>r.kind===kind).length);
    if(mode==='comms')for(const r of rows.slice(0,20))lines.push('• '+(labels[r.kind]||'Eintrag')+': '+r.title+(r.day?' ('+r.day+')':''));
   }
  }
 }
 if(mode==='search'){
  const hits=all.filter(r=>r.title.toLocaleLowerCase('de').includes(term));
  lines.push('Titelsuche: '+hits.length+' Treffer in den erfolgreich geladenen Bereichen.');
  for(const r of hits.slice(0,30))lines.push('• '+(labels[r.kind]||'Eintrag')+': '+r.title);
  if(hits.length>30)lines.push('Weitere Treffer vorhanden; bitte Suche eingrenzen.');
 }
 lines.push('Keine externen Aktionen ausgeführt. Keine Dokumentinhalte oder Nachrichtentexte an ein KI-Modell gesendet.');
 return lines.join('\n');
}
export function attachJarvis({getSession,getTenant,getClients,lock}){
 const $=id=>document.getElementById(id);
 let epoch=0;
 const clear=()=>{epoch++;$('jv-form').reset();$('jv-query').value='';$('jv-output').textContent='';$('jv-status').textContent='';$('jv-query-wrap').hidden=true;$('jv-query').required=false};
 $('jv-mode').addEventListener('change',()=>{const search=['search','knowledge'].includes($('jv-mode').value);$('jv-query-wrap').hidden=!search;$('jv-query').required=search;if(!search)$('jv-query').value=''});
 $('jv-form').addEventListener('submit',e=>{e.preventDefault();const mode=$('jv-mode').value,query=$('jv-query').value;lock(async()=>{
  const session=getSession(),tenant=getTenant(),ticket=++epoch;
  if(!session||!tenant)return clear();
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant;
  $('jv-output').textContent='';$('jv-status').textContent='Unternehmensdaten werden gelesen …';$('jv-run').disabled=true;
  try{
   const clients=getClients();
   let output;
   if(mode==='knowledge')output=knowledgeReport(await searchKnowledge({client:clients.files,token:session.token,tenant,query,isCurrent:current}));
   else output=report(mode,query,await collectContext({clients,token:session.token,tenant,mode,query}));
   if(!current())return;
   $('jv-output').textContent=output;$('jv-status').textContent='Auswertung abgeschlossen.';
  }catch{if(current())$('jv-status').textContent='Auswertung nicht möglich. Bitte Eingaben und Zugriff prüfen.'}
  finally{$('jv-run').disabled=false}
 })});
 return {clear};
}
