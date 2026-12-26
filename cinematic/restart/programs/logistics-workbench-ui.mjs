import {LABELS,validateRecord,upsert,metrics,exportBackup,importBackup,report,demo,draftRampHandover,importRampHandover,snapshot,handoffPayload} from './logistics-workbench.mjs';
import {makeStore} from './local-store.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('logistics-workbench',snapshot);
const $=id=>document.getElementById(id);
let data={shift:[],returns:[]};const editing={shift:null,returns:null};let rampDraft=null,rampImportPending=false,persisted=data,saved=true,storageWarning='';
const status=t=>{$('workbench-status').textContent=[t,storageWarning].filter(Boolean).join(' ')};
function reset(type){if(type==='shift'){rampDraft=null;$('shift-form').elements.namedItem('id').readOnly=false;}editing[type]=null;$(type+'-form').reset();$(type+'-save').textContent=type==='shift'?'Übergabe hinzufügen':'Retoure hinzufügen';$(type+'-cancel').hidden=true;}
const pretty=v=>Object.hasOwn(LABELS,v)?LABELS[v]:String(v);
function render(){
 if(data!==persisted){persisted=data;const r=store.save(data);const wasUnsaved=!saved;saved=r.ok;storageWarning=r.ok?'':r.error+' Aktuelle Änderungen sind nur in diesem Tab. Beim Neuladen können frühere Daten erscheinen; bitte vorhandene Einträge exportieren.';if(!r.ok)status('');else if(wasUnsaved)status('Änderungen jetzt im Browserspeicher gesichert.');}
 const m=metrics(data);$('workbench-kpis').textContent='Schicht: '+m.shiftTotal+' Einträge · '+m.shiftOpen+' offen · '+m.urgentOpen+' dringend offen\nRetouren: '+m.returnsTotal+' Vorgänge · '+m.returnsOpen+' offen · '+m.damaged+' beschädigte Stücke · '+m.shortage+' Fehlmenge · '+m.excess+' Mehrmenge';
 for(const type of ['shift','returns']){
  const body=$(type+'-rows');body.replaceChildren();const filter=$(type+'-filter').value;
  for(const row of data[type].filter(r=>filter==='all'||filter==='pending'&&!['done','resolved'].includes(r.state)||filter==='closed'&&['done','resolved'].includes(r.state))){
   const tr=document.createElement('tr');
   const values=type==='shift'?[row.id,row.day,row.shift,row.category,row.priority,row.team,row.state,row.note]:[row.id,row.sku,row.expected,row.received,row.damaged,row.received-row.expected,row.reason,row.state,row.note];
   for(const v of values){const td=document.createElement('td');td.textContent=pretty(v);tr.append(td);}
   const td=document.createElement('td');for(const [label,action] of [['Bearbeiten',()=>{if(type==='shift'&&rampDraft){status('Bitte den Rampenentwurf zuerst speichern oder abbrechen.');return;}editing[type]=row.id;for(const [k,v] of Object.entries(row))$(type+'-form').elements.namedItem(k).value=v;$(type+'-save').textContent='Änderung speichern';$(type+'-cancel').hidden=false;$(type+'-form').elements.namedItem('id').focus();}],['Entfernen',()=>{if(!confirm('Diesen lokalen Eintrag entfernen?'))return;data={...data,[type]:data[type].filter(r=>r.id!==row.id)};if(editing[type]===row.id)reset(type);render();status('Eintrag entfernt.');}]]){
    const button=document.createElement('button');button.type='button';button.textContent=label;button.setAttribute('aria-label',label+' '+row.id);button.addEventListener('click',action);td.append(button);
   }tr.append(td);body.append(tr);
  }
 }
 $('export-backup').disabled=$('export-report').disabled=!data.shift.length&&!data.returns.length;
}
for(const type of ['shift','returns']){
 $(type+'-form').addEventListener('submit',e=>{e.preventDefault();try{const row=Object.fromEntries(new FormData(e.target));if(type==='returns')for(const k of ['expected','received','damaged']){if(!/^\d+$/.test(row[k]))throw Error();row[k]=Number(row[k]);}if(type==='shift'&&rampDraft&&row.id!==rampDraft.id)throw Error();data={...data,[type]:upsert(type,data[type],validateRecord(type,row),editing[type])};reset(type);render();status('Eintrag in der aktuellen Liste übernommen.');}catch{status('Eingaben, Menge oder doppelte ID prüfen.');}});
 $(type+'-cancel').addEventListener('click',()=>reset(type));if(type==='shift')$(type+'-form').addEventListener('input',()=>{$(type+'-cancel').hidden=false;});$(type+'-filter').addEventListener('change',render);
}
function download(name,text,mime){const url=URL.createObjectURL(new Blob([text],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('load-workbench-demo').addEventListener('click',()=>{if((data.shift.length||data.returns.length||shiftHasDraft())&&!confirm('Aktuelle lokale Daten und Eingaben durch Beispiele ersetzen?'))return;data=demo();reset('shift');reset('returns');render();status('Synthetische Beispiele geladen.');});
$('export-backup').addEventListener('click',()=>download('logistik-sicherung.json',exportBackup(data),'application/json'));
$('export-report').addEventListener('click',()=>download('logistik-bericht.txt',report(data),'text/plain;charset=utf-8'));
$('import-backup').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>1000000)throw Error();const next=importBackup(await f.text());if((data.shift.length||data.returns.length||shiftHasDraft())&&!confirm('Aktuelle lokale Daten und Eingaben durch Sicherung ersetzen?'))return;data=next;reset('shift');reset('returns');render();status('Sicherung geprüft und übernommen.');}catch{status('Sicherung ungültig. Bestehende Daten unverändert.');}finally{e.target.value='';}});
// Separate local file import: this only fills the review form and never modifies a saved record.
const shiftHasDraft=()=>editing.shift!==null||rampDraft!==null||['id','day','note'].some(k=>$('shift-form').elements.namedItem(k).value!=='')||
 ['shift','category','priority','team','state'].some(k=>$('shift-form').elements.namedItem(k).selectedIndex!==0);
$('import-ramp-handover').addEventListener('change',async e=>{
 const file=e.target.files[0];if(!file)return;
 if(rampImportPending){e.target.value='';return;}
 rampImportPending=true;
 try{
  if(file.size>4096)throw Error();
  const draft=importRampHandover(await file.text(),data.shift);
  if(shiftHasDraft()){status('Nicht übernommen: erst aktuelle Schichteingaben speichern oder abbrechen.');return;}
  rampDraft=draft;
  for(const [k,v] of Object.entries(draft))$('shift-form').elements.namedItem(k).value=v;
  $('shift-form').elements.namedItem('id').readOnly=true;
  $('shift-cancel').hidden=false;
  status('Rampenentwurf lokal geprüft. ID gebunden; Schicht, Status und Inhalt prüfen. Noch nicht gespeichert.');
  $('shift-form').elements.namedItem('shift').focus();
 }catch{status('Rampenentwurf ungültig oder bereits vorhanden. Bestehende Daten unverändert.');}
 finally{rampImportPending=false;e.target.value='';}
});
window.addEventListener('beforeunload',e=>{if(!saved||rampDraft){e.preventDefault();e.returnValue='';}});
{const l=store.load();if(l.value){data=persisted=l.value;}render();status(l.ok?(l.value?'Lokal gespeicherte Daten geladen.':''):l.error);}
mountHandoff({program:'logistics-workbench',collect:()=>handoffPayload(data)});

// Only the known fixed synthetic IDs can prefill; no URL-supplied operational data.
const rampId=new URLSearchParams(location.search).get('demoRamp');
if(rampId){
 const draft=draftRampHandover(rampId);
 if(draft){for(const [k,v] of Object.entries(draft))$('shift-form').elements.namedItem(k).value=v;
  status('Synthetischer Übergabeentwurf vorbereitet. Schicht und Inhalt fachlich prüfen und bei Bedarf anpassen; noch nicht gespeichert.');}
 else status('Unbekannte Demo-Lieferung; nichts übernommen.');
}
