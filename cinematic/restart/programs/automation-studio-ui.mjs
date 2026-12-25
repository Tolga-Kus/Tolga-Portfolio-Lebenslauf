import {LABELS,validateWorkflow,runWorkflow,readWorkflow,demoWorkflow,handoffPayload} from './automation-studio.mjs';
import {makeStore} from './local-store.mjs';
import {QR_REVIEW_SCHEMA,readTouchpointReview} from './touchpoint-review.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('automation-studio',validateWorkflow);
import {demoRows} from './ramp-register.mjs';
import {demo} from './logistics-workbench.mjs';
const $=id=>document.getElementById(id);
let draft=demoWorkflow(),approved=[],result=null,revision=0,importGeneration=0,dirty=null,saved=true,storageWarning="",actionStatus="";
// Only valid workflows are persisted; an invalid intermediate state keeps the last valid copy.
const persist=()=>{
 try{validateWorkflow(draft);const r=store.save(draft);saved=r.ok;storageWarning=r.ok?"":r.error+" Aktuelle Änderungen sind nur in diesem Tab. Bitte gültigen Workflow als Datei sichern.";}
 catch{saved=false;storageWarning="Workflow ungültig – zuletzt gültige Sicherung bleibt erhalten. Bitte Eingaben prüfen.";}
 showStatus();
};
const showStatus=()=>{$('flow-status').textContent=[actionStatus,storageWarning].filter(Boolean).join(" ");};
const status=t=>{actionStatus=t;showStatus();};
const states={completed:'Abgeschlossen',awaiting_review:'Freigabe erforderlich',condition_stopped:'Bedingung nicht erfüllt – gestoppt',failed:'Fehler – gestoppt'};
function clearResult(){revision++;approved=[];result=null;$('flow-results').replaceChildren();$('flow-approve').hidden=true;$('flow-report').disabled=true;}
function apply(next){draft=next;dirty=null;clearResult();render();}
function defaults(type){
 if(type==='ramp')return {rows:demoRows(),day:'',waitLimit:30};
 if(type==='margin')return {netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20};
 if(type==='roi')return {minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000};
 if(type==='handover')return demo();
 if(type==='review')return {note:'Ergebnisse fachlich prüfen.'};
 if(type==='condition'){
  const source=draft.steps.find(s=>['ramp','margin','roi','handover'].includes(s.type));
  const field={ramp:'averageWait',margin:'resultBeforeTaxCents',roi:'estimatedNetValueCents',handover:'shiftOpen'}[source?.type];
  return {source:source?.id??'',field:field??'',operator:'gte',value:0};
 }
 return {};
}
const el=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
function render(){
 $('flow-name').value=draft.name;
 const list=$('flow-steps');list.replaceChildren();
 for(const [i,s] of draft.steps.entries()){
  const item=el('section','',list);item.className='flow-step';
  el('h3',(i+1)+'. '+LABELS[s.type]+' · '+s.id,item);
  const label=el('label','Eingaben (JSON)',item),input=el('textarea','',label);
  input.value=JSON.stringify(s.input,null,2);input.rows=5;input.setAttribute('aria-label','Eingaben '+s.id);
  const controls=el('div','',item);
  const b=(name,action,disabled=false)=>{const button=el('button',name,controls);button.type='button';button.disabled=disabled;button.addEventListener('click',action);return button;};
  input.addEventListener('input',()=>{
   dirty=s.id;clearResult();status('Eingaben geändert. Bitte Eingaben übernehmen.');
   $('flow-run').disabled=true;$('flow-save').disabled=true;$('flow-add').disabled=true;
   for(const other of list.querySelectorAll('textarea'))other.disabled=other!==input;
   for(const other of list.querySelectorAll('button'))other.disabled=true;
   accept.disabled=false;revert.disabled=false;
  });
  const accept=b('Eingaben übernehmen',()=>{try{const v=JSON.parse(input.value);if(!v||typeof v!=='object'||Array.isArray(v))throw Error();draft.steps[i].input=v;dirty=null;clearResult();render();status('Eingaben übernommen. Workflow vor Ausführung prüfen.');}catch{status('JSON ungültig. Bitte korrigieren.');}});
  const revert=b('Änderung verwerfen',()=>{dirty=null;clearResult();render();status('Änderung verworfen.');},true);
  b('Nach oben',()=>{const next=structuredClone(draft);[next.steps[i-1],next.steps[i]]=[next.steps[i],next.steps[i-1]];apply(next);},i===0||s.type==='report');
  b('Nach unten',()=>{const next=structuredClone(draft);[next.steps[i+1],next.steps[i]]=[next.steps[i],next.steps[i+1]];apply(next);},i>=draft.steps.length-2||s.type==='report');
  b('Entfernen',()=>{const next=structuredClone(draft);next.steps.splice(i,1);apply(next);},s.type==='report');
 }
 $('flow-run').disabled=false;$('flow-save').disabled=false;$('flow-add').disabled=false;
 persist();
}
function showResult(){
 const list=$('flow-results');list.replaceChildren();
 for(const r of result.results){const item=el('section','',list);el('h3',r.id+' · '+states[r.status],item);el('pre',JSON.stringify(r.output,null,2),item);}
 $('flow-approve').hidden=result.status!=='awaiting_review';
 $('flow-report').disabled=result.status!=='completed';
 status(states[result.status]+'. Nur lokale Berechnung, keine externe Ausführung.');
}
function run(){if(dirty!==null)return;try{result=runWorkflow(draft,approved);showResult();}catch{clearResult();status('Workflow ungültig. Reihenfolge, Eingaben oder Referenzen prüfen.');}}
$('flow-name').addEventListener('input',e=>{draft={...draft,name:e.target.value};clearResult();persist();status('Name geändert.');});
$('flow-add').addEventListener('click',()=>{
 if(draft.steps.length>=12){status('Maximal 12 Schritte.');return;}
 const type=$('flow-type').value;if(!Object.hasOwn(LABELS,type)||type==='report')return;
 let n=1;while(draft.steps.some(s=>s.id===type+'-'+n))n++;
 draft.steps.splice(draft.steps.length-1,0,{id:type+'-'+n,type,input:defaults(type)});clearResult();render();status('Schritt hinzugefügt.');
});
$('flow-run').addEventListener('click',()=>{approved=[];run();});
$('flow-approve').addEventListener('click',()=>{
 const pending=result?.results.at(-1),ticket=revision;
 if(!pending||pending.status!=='awaiting_review'||!confirm('Lokale Ergebnisse prüfen und Workflow fortsetzen? Keine externe Aktion.'))return;
 if(ticket!==revision)return;approved.push(pending.id);run();
});
function download(name,data){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('flow-save').addEventListener('click',()=>{try{download('workflow.json',validateWorkflow(draft));}catch{status('Workflow ungültig. Kein Export.');}});
$('flow-report').addEventListener('click',()=>{if(result?.status==='completed')download('workflow-ergebnis.json',result);});
$('flow-demo').addEventListener('click',()=>{if(confirm('Workflow durch synthetisches Beispiel ersetzen?')){apply(demoWorkflow());status('Beispiel geladen.');}});
$('flow-import').addEventListener('change',async e=>{const f=e.target.files[0],ticket=revision;if(!f)return;const generation=++importGeneration;try{if(f.size>250000)throw Error();const raw=await f.text();if(generation!==importGeneration)return;if(ticket!==revision){status('Daten geändert – Datei nicht übernommen. Bestehender Workflow unverändert.');return;}const header=JSON.parse(raw.replace(/^\ufeff/,''));const qr=header?.schema===QR_REVIEW_SCHEMA?await readTouchpointReview(raw):null;if(generation!==importGeneration)return;if(ticket!==revision){status('Daten geändert – Datei nicht übernommen. Bestehender Workflow unverändert.');return;}const next=qr?qr.workflow:readWorkflow(raw);const question=qr?'QR-Prüfworkflow mit dieser exakten Quelle übernehmen?\nIdee '+qr.project.idea_id+' · '+qr.project.brand+' · '+qr.project.headline+'\nZieladresse: '+qr.project.target_url+'\n'+qr.sourceSha256+'\nNur lokale Prüfung. Bestehenden Workflow und noch nicht übernommene Eingaben ersetzen? Keine Zielseite geöffnet.':'Workflow und noch nicht übernommene Eingaben ersetzen?';if(confirm(question)){apply(next);status(qr?'QR-Prüfworkflow importiert. '+qr.sourceSha256+' · Keine Freigaben übernommen, keine Zielseite geöffnet.':'Workflow importiert. Keine Freigaben übernommen.');}}catch{if(generation===importGeneration)status('Import ungültig. Bestehender Workflow unverändert.');}finally{if(generation===importGeneration)e.target.value='';}});
{const l=store.load();if(l.value)draft=l.value;render();status(l.ok?(l.value?'Lokal gespeicherten Workflow geladen.':''):l.error);}
window.addEventListener('beforeunload',e=>{if(!saved||dirty!==null){e.preventDefault();e.returnValue='';}});
mountHandoff({program:'automation-studio',collect:()=>{if(dirty!==null)throw Error('Bitte zuerst die geänderten Eingaben übernehmen.');return handoffPayload(draft,result);}});
