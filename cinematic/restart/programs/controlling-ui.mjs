import {SOURCES,readSource,emptySources,demoSources,calculateReport} from './controlling.mjs';
import {euro} from './crm.mjs';
const $=id=>document.getElementById(id);
let sources=emptySources(),kind={ramp:'Nicht geladen',logistics:'Nicht geladen',crm:'Nicht geladen'},report=null,revision=0;
const status=t=>{$('control-status').textContent=t;};
const number=v=>v===null?'Keine Daten':String(v);
const line=(id,value)=>{$(id).textContent=value;};
function render(){
 report=calculateReport(sources,$('control-date').value);
 const d=report.delivery,l=report.logistics,c=report.crm;
 for(const key of Object.keys(SOURCES))line('source-'+key,kind[key]);
 line('control-delivery',d?'Lieferungen: '+d.count+' · Verspätet: '+d.late+' ('+number(d.latePercent)+' %)\nØ Wartezeit: '+number(d.averageWait)+' min · Abfertigung: '+number(d.averageHandling)+' min\nGesamtwartezeit: '+d.totalWait+' min':'Keine Quelle geladen.');
 line('control-logistics',l?'Offene Schichtaufgaben: '+l.shiftOpen+' · Dringend: '+l.urgentOpen+'\nOffene Retouren: '+l.returnsOpen+' · Beschädigt: '+l.damaged+' · Fehlmenge: '+l.shortage:'Keine Quelle geladen.');
 line('control-crm',c?'Offene Vorgänge: '+c.openCount+' · Angebote: '+c.proposalCount+'\nOffenes Nettovolumen: '+euro(c.openNetCents)+' · Kalkulierter Deckungsbeitrag: '+euro(c.openContributionCents)+'\nManuell gewonnene Vorgänge: '+euro(c.wonNetCents)+' · Fällige Wiedervorlagen: '+c.dueCount:'Keine Quelle geladen.');
 $('control-export').disabled=report.sourceCount===0;
 line('control-sources',report.sourceCount+' von 3 Quellen geladen.');
}
for(const key of Object.keys(SOURCES)){
 const input=$('import-'+key);
 input.addEventListener('change',async()=>{
  const f=input.files[0],ticket=revision;if(!f)return;
  try{
   if(f.size>1000000)throw Error();
   const next=readSource(key,await f.text());if(ticket!==revision)throw Error();
   if(sources[key]!==null&&!confirm('Diese Quelle ersetzen?'))return;
   sources[key]=next;kind[key]='Importiert (nicht extern verifiziert)';revision++;render();status(SOURCES[key]+': geprüft und übernommen.');
  }catch{status('Import ungültig oder Daten geändert. Bestehende Quelle unverändert.');}
  finally{input.value='';}
 });
 $('clear-'+key).addEventListener('click',()=>{sources[key]=null;kind[key]='Nicht geladen';revision++;render();status('Quelle entfernt.');});
}
$('control-date').addEventListener('change',()=>{if(!$('control-date').value)$('control-date').value='2026-12-15';render();});
$('control-demo').addEventListener('click',()=>{if(report.sourceCount&&!confirm('Alle Quellen durch synthetische Beispiele ersetzen?'))return;sources=demoSources();for(const k of Object.keys(SOURCES))kind[k]='Synthetische Beispieldaten';revision++;render();status('Beispieldaten geladen.');});
$('control-export').addEventListener('click',()=>{if(!report.sourceCount)return;const data={...report,sourceLabels:{...kind}};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='controlling-bericht.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
render();
