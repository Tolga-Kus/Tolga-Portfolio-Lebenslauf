import {SOURCES,readSource,emptySources,demoSources,calculateReport,localSources,LOCAL_VALIDATORS,handoffPayload,managementActions,createManagementReport,printManagementReport} from './controlling.mjs';
import {makeStore} from './local-store.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const STORE_NAMES={ramp:'ramp-register',logistics:'logistics-workbench',crm:'crm'};
import {euro} from './crm.mjs';
const $=id=>document.getElementById(id);
let sources=emptySources(),kind={ramp:'Nicht geladen',logistics:'Nicht geladen',crm:'Nicht geladen'},report=null,revision=0,printTicket=0,pendingImports=0;
const status=t=>{$('control-status').textContent=t;};
const number=v=>v===null?'Keine Daten':String(v);
const line=(id,value)=>{$(id).textContent=value;};
const syncPrint=()=>{$('control-print').disabled=pendingImports>0||!report?.sourceCount||$('control-date').value!==report?.asOf;};
function render(){
 printTicket++;$('control-print-status').textContent='';
 if(!$('control-date').value)$('control-date').value='2026-12-15';
 report=calculateReport(sources,$('control-date').value);
 const d=report.delivery,l=report.logistics,c=report.crm;
 for(const key of Object.keys(SOURCES))line('source-'+key,kind[key]);
 line('control-delivery',d?'Lieferungen: '+d.count+' · Verspätet: '+d.late+' ('+number(d.latePercent)+' %)\nØ Wartezeit: '+number(d.averageWait)+' min · Abfertigung: '+number(d.averageHandling)+' min\nGesamtwartezeit: '+d.totalWait+' min':'Keine Quelle geladen.');
 line('control-logistics',l?'Offene Schichtaufgaben: '+l.shiftOpen+' · Dringend: '+l.urgentOpen+'\nOffene Retouren: '+l.returnsOpen+' · Beschädigt: '+l.damaged+' · Fehlmenge: '+l.shortage:'Keine Quelle geladen.');
 line('control-crm',c?'Offene Vorgänge: '+c.openCount+' · Angebote: '+c.proposalCount+'\nOffenes Nettovolumen: '+euro(c.openNetCents)+' · Kalkulierter Deckungsbeitrag: '+euro(c.openContributionCents)+'\nManuell gewonnene Vorgänge: '+euro(c.wonNetCents)+' · Fällige Wiedervorlagen: '+c.dueCount:'Keine Quelle geladen.');
 $('control-export').disabled=report.sourceCount===0;
 line('control-sources',report.sourceCount+' von 3 Quellen geladen.');
 const next=$('control-next');next.replaceChildren();
 const actions=report.sourceCount?managementActions(report):[];
 for(const a of actions){const li=document.createElement('li');li.textContent=a.priority+' · '+a.reason+' '+a.action;next.append(li);}
 line('control-next-empty',!report.sourceCount?'Zuerst mindestens eine Quelle laden.':actions.length?'':'Keine dieser festen Prüfregeln ausgelöst; das beweist keinen störungsfreien Betrieb.');
 syncPrint();
}
for(const key of Object.keys(SOURCES)){
 const input=$('import-'+key);
 input.addEventListener('change',async()=>{
  const f=input.files[0],ticket=revision;if(!f)return;
  pendingImports++;printTicket++;syncPrint();$('control-print-status').textContent='Quelle wird lokal geprüft …';
  try{
   if(f.size>1000000)throw Error();
   const next=readSource(key,await f.text());if(ticket!==revision)throw Error();
   if(sources[key]!==null&&!confirm('Diese Quelle ersetzen?'))return;
   sources={...sources,[key]:next};kind[key]='Importiert (nicht extern verifiziert)';revision++;render();status(SOURCES[key]+': geprüft und übernommen.');
  }catch{status('Import ungültig oder Daten geändert. Bestehende Quelle unverändert.');}
  finally{input.value='';pendingImports--;syncPrint();$('control-print-status').textContent='';}
 });
 $('clear-'+key).addEventListener('click',()=>{sources={...sources,[key]:null};kind[key]='Nicht geladen';revision++;render();status('Quelle entfernt.');});
}
$('control-date').addEventListener('input',()=>{printTicket++;$('control-print-status').textContent='';$('control-print').disabled=true;});
$('control-date').addEventListener('change',()=>{if(!$('control-date').value)$('control-date').value='2026-12-15';render();});
$('control-demo').addEventListener('click',()=>{if(report.sourceCount&&!confirm('Alle Quellen durch synthetische Beispiele ersetzen?'))return;sources=demoSources();for(const k of Object.keys(SOURCES))kind[k]='Synthetische Beispieldaten';revision++;render();status('Beispieldaten geladen.');});
$('control-export').addEventListener('click',()=>{if(!report.sourceCount)return;const data={...report,sourceLabels:{...kind}};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='controlling-bericht.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});

$('control-print').addEventListener('click',async()=>{
 if(!report?.sourceCount||pendingImports||$('control-print').disabled)return;
 const snapshot=sources,labels={...kind},asOf=$('control-date').value,ticket=++printTicket,reportSnapshot=report;
 $('control-print').disabled=true;
 try{
  const packet=await createManagementReport(snapshot,asOf,labels);
  if(ticket!==printTicket)return;
  const html=await printManagementReport(snapshot,asOf,labels,packet);
  if(ticket!==printTicket)return;
  if(pendingImports||snapshot!==sources||report!==reportSnapshot||$('control-date').value!==asOf||JSON.stringify(labels)!==JSON.stringify(kind)||JSON.stringify(packet.report)!==JSON.stringify(report))throw Error('stale');
  const url=URL.createObjectURL(new Blob([html],{type:'text/html'}));const a=document.createElement('a');a.href=url;a.download='controlling-management-uebersicht.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  $('control-print-status').textContent='Druckbare Übersicht für den aktuellen lokalen Datenstand gesichert. Nichts gesendet oder ausgeführt.';
 }catch{if(ticket===printTicket)$('control-print-status').textContent='Management-Übersicht nicht erstellt. Aktuellen Stand und Prüfumgebung kontrollieren.';}
 finally{if(ticket===printTicket)syncPrint();}
});
$('control-local').addEventListener('click',()=>{
 const values={},missing=[],broken=[];
 for(const k of Object.keys(SOURCES)){const l=makeStore(STORE_NAMES[k],LOCAL_VALIDATORS[k]).load();if(!l.ok)broken.push(SOURCES[k]);else if(l.value===null)missing.push(SOURCES[k]);values[k]=l.ok?l.value:null;}
 try{
  const next=localSources(values),count=Object.values(next).filter(v=>v!==null).length;
  if(!count){status('Keine lokal gespeicherten Programmdaten gefunden'+(broken.length?' (ungültig: '+broken.join(', ')+')':'')+'.');return;}
  if(report.sourceCount&&!confirm('Geladene Quellen durch lokale Programmdaten ersetzen?'))return;
  sources=next;for(const k of Object.keys(SOURCES))kind[k]=next[k]===null?'Nicht geladen':'Lokal aus Programm (dieses Gerät)';revision++;render();
  status(count+' Quelle(n) aus lokalen Programmen übernommen.'+(missing.length?' Ohne Daten: '+missing.join(', ')+'.':'')+(broken.length?' Ungültig: '+broken.join(', ')+'.':''));
 }catch{status('Lokale Programmdaten ungültig. Bestehende Quellen unverändert.');}
});
render();
mountHandoff({program:'controlling',collect:()=>handoffPayload(report,kind)});
