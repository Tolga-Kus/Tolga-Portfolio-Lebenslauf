import {FIELDS,parseCsv,exportCsv,upsert,summarize,demoRows,validateRows,handoffPayload} from './ramp-register.mjs';
import {makeStore} from './local-store.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('ramp-register',validateRows);
import {exportRampHandover} from './logistics-workbench.mjs';
const $=id=>document.getElementById(id);
let rows=[],editing=null,persisted=rows,saved=true,storageWarning='';
const status=t=>{$('register-status').textContent=[t,storageWarning].filter(Boolean).join(' ')};
const fmt=v=>v===null?'–':String(v);
function reset(){editing=null;$('delivery-form').reset();$('delivery-save').textContent='Lieferung hinzufügen';$('delivery-cancel').hidden=true;}
function render(){
 if(rows!==persisted){persisted=rows;const r=store.save(rows);const wasUnsaved=!saved;saved=r.ok;storageWarning=r.ok?'':r.error+' Aktuelle Änderungen sind nur in diesem Tab. Beim Neuladen können frühere Daten erscheinen; bitte vorhandene Einträge exportieren.';if(!r.ok)status('');else if(wasUnsaved)status('Änderungen jetzt im Browserspeicher gesichert.');}
 try{
  const result=summarize(rows,{day:$('day-filter').value,filter:$('status-filter').value,waitLimit:Number($('wait-limit').value)});
  $('register-kpis').textContent='Lieferungen: '+result.count+' · Verspätet: '+result.late+' · Wartezeit ab Grenzwert: '+result.waiting+'\nØ Wartezeit: '+fmt(result.averageWait)+' min · Ø Abfertigung: '+fmt(result.averageHandling)+' min · Gesamte Wartezeit: '+result.totalWait+' min';
  const body=$('delivery-rows');body.replaceChildren();
  for(const row of result.rows){
   const tr=document.createElement('tr');
   for(const v of [row.id,row.arrival,row.delayMinutes,row.waitMinutes,row.handlingMinutes]){const td=document.createElement('td');td.textContent=v;tr.append(td);}
   const td=document.createElement('td');
   for(const [label,action] of [['Bearbeiten',()=>{editing=row.id;for(const k of FIELDS)$('delivery-form').elements.namedItem(k).value=row[k];$('delivery-save').textContent='Änderung speichern';$('delivery-cancel').hidden=false;$('delivery-form').elements.namedItem('id').focus();}],['Entfernen',()=>{if(!confirm('Diese Lieferung aus der lokalen Liste entfernen?'))return;rows=rows.filter(r=>r.id!==row.id);if(editing===row.id)reset();render();status('Lieferung entfernt.');}],['Übergabeentwurf',()=>{try{const selected=Object.fromEntries(FIELDS.map(k=>[k,row[k]]));download('rampen-uebergabe.json',exportRampHandover(selected,Number($('wait-limit').value)),'application/json');status('Lokaler Übergabeentwurf erstellt. Im Logistikarbeitsplatz importieren, Schicht prüfen und getrennt speichern.');}catch{status('Übergabeentwurf nicht möglich. Eingaben prüfen.');}}]]){
    const b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-label',label+' '+row.id);b.addEventListener('click',action);td.append(b);
   }tr.append(td);body.append(tr);
  }
  $('export-filtered').disabled=result.count===0;$('export-all').disabled=rows.length===0;
 }catch{status('Filter prüfen.');$('delivery-rows').replaceChildren();$('register-kpis').textContent='Keine gültige Auswertung.';$('export-filtered').disabled=true;$('export-all').disabled=true;}
}
function download(name,data,mime='text/csv;charset=utf-8'){const url=URL.createObjectURL(new Blob([mime==='application/json'?data:'\ufeff'+data],{type:mime}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('delivery-form').addEventListener('submit',e=>{e.preventDefault();try{rows=upsert(rows,Object.fromEntries(new FormData(e.target)),editing);reset();render();status('Lieferung in der aktuellen Liste erfasst.');}catch{status('Vorgangs-ID, Zeitfolge oder Duplikat prüfen.');}});
$('delivery-cancel').addEventListener('click',reset);
$('load-demo').addEventListener('click',()=>{if(rows.length&&!confirm('Aktuelle lokale Liste durch Beispieldaten ersetzen?'))return;rows=demoRows();reset();render();status('Drei synthetische Lieferungen geladen.');});
$('import-csv').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>250000)throw Error();const next=parseCsv(await file.text());if(rows.length&&!confirm('Aktuelle lokale Liste durch CSV ersetzen?'))return;rows=next;reset();render();status(next.length+' Lieferungen importiert und geprüft.');}catch{status('CSV nicht übernommen. Spalten, IDs, Zeitfolge und Dateigröße prüfen.');}finally{e.target.value='';}});
for(const id of ['day-filter','status-filter','wait-limit'])$(id).addEventListener('input',render);
$('export-all').addEventListener('click',()=>download('rampencontrol-alle.csv',exportCsv(rows)));
$('export-filtered').addEventListener('click',()=>{try{const selected=summarize(rows,{day:$('day-filter').value,filter:$('status-filter').value,waitLimit:Number($('wait-limit').value)}).rows.map(r=>Object.fromEntries(FIELDS.map(k=>[k,r[k]])));download('rampencontrol-auswertung.csv',exportCsv(selected));}catch{status('Export nicht möglich.');}});
window.addEventListener('beforeunload',e=>{if(!saved){e.preventDefault();e.returnValue='';}});
{const l=store.load();if(l.value){rows=persisted=l.value;}render();status(l.ok?(l.value?'Lokal gespeicherte Lieferungen geladen ('+l.value.length+').':''):l.error);}
mountHandoff({program:'ramp-register',collect:()=>handoffPayload(rows,{waitLimit:Number($('wait-limit').value)})});
