import {STAGES,validateRecord,validateList,upsert,metrics,quote,offer,exportBackup,importBackup,demo,euro,pipelineCsv,handoffPayload} from './crm.mjs';
import {makeStore} from './local-store.mjs';
import {mountHandoff} from './mos-handoff-ui.mjs';
const store=makeStore('crm',validateList);
const $=id=>document.getElementById(id),form=$('crm-form');
let rows=[],editing=null,revision=0,saved=true,storageWarning='';
const localToday=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const status=t=>{$('crm-status').textContent=[t,storageWarning].filter(Boolean).join(' ');};
function reset(){editing=null;form.reset();$('crm-submit').textContent='Vorgang hinzufügen';$('crm-cancel').hidden=true;}
const add=(tag,text,parent)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e;};
function download(name,text,type='text/plain'){const u=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function render(){
 const m=metrics(rows,$('crm-date').value);
 $('crm-kpis').textContent='Vorgänge: '+m.count+' · Offen: '+m.openCount+' · Angebote: '+m.proposalCount+' · Gewonnen (manuell): '+m.wonCount+'\nOffenes Nettovolumen: '+euro(m.openNetCents)+' · Kalkulierter Deckungsbeitrag: '+euro(m.openContributionCents)+'\nManuell gewonnene Vorgänge: '+euro(m.wonNetCents)+' · Fällige Wiedervorlagen: '+m.dueCount;
 const body=$('crm-rows');body.replaceChildren();
 const filter=$('crm-filter').value,search=$('crm-search').value.toLocaleLowerCase('de');
 for(const r of rows.filter(r=>(filter==='all'||filter===r.stage||filter==='due'&&!['won','lost'].includes(r.stage)&&r.followUp&&r.followUp<=$('crm-date').value)&&[r.company,r.service,r.id].some(x=>x.toLocaleLowerCase('de').includes(search)))){
  const tr=add('tr','',body);
  for(const v of [r.id,r.company,r.service,STAGES[r.stage],euro(r.netCents),euro(quote(r).contributionCents),r.followUp||'–',r.note])add('td',v,tr);
  const td=add('td','',tr);
  for(const [label,action] of [['Bearbeiten',()=>{editing=r.id;for(const [k,v] of Object.entries(r))form.elements.namedItem(k).value=k.endsWith('Cents')?(v/100).toFixed(2):v;$('crm-submit').textContent='Änderung speichern';$('crm-cancel').hidden=false;form.elements.namedItem('id').focus();}],['Angebotsentwurf',()=>download(r.id+'-angebot.txt',offer(r))],['Entfernen',()=>{if(!confirm('Vorgang lokal entfernen?'))return;rows=rows.filter(x=>x.id!==r.id);revision++;if(editing===r.id)reset();render();status('Vorgang entfernt.');}]]){
   const b=add('button',label,td);b.type='button';b.setAttribute('aria-label',label+' '+r.id);b.addEventListener('click',action);
  }
 }
 $('crm-export').disabled=$('crm-csv').disabled=$('crm-clear').disabled=!rows.length;
 if(revision>0){const r=store.save(rows);const wasUnsaved=!saved;saved=r.ok;storageWarning=r.ok?'':r.error+' Aktuelle Änderungen sind nur in diesem Tab. Beim Neuladen können frühere Daten erscheinen; bitte vorhandene Einträge exportieren.';if(!r.ok)status('');else if(wasUnsaved)status('Änderungen jetzt im Browserspeicher gesichert.');}
}
function cents(s){if(typeof s!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))throw Error();const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));}
form.addEventListener('submit',e=>{e.preventDefault();try{const v=Object.fromEntries(new FormData(form));v.netCents=cents(v.netCents);v.costCents=cents(v.costCents);rows=upsert(rows,validateRecord(v),editing);revision++;reset();render();status('Vorgang in der aktuellen Liste übernommen.');}catch{status('Eingaben oder doppelte ID prüfen.');}});
$('crm-cancel').addEventListener('click',reset);
$('crm-filter').addEventListener('change',render);$('crm-search').addEventListener('input',render);
$('crm-date').addEventListener('change',()=>{if(!$('crm-date').value)$('crm-date').value=localToday();render();});
$('crm-demo').addEventListener('click',()=>{if(rows.length&&!confirm('Bestehende Daten durch synthetische Beispiele ersetzen?'))return;rows=demo();revision++;reset();render();status('Synthetische Beispiele geladen.');});
$('crm-export').addEventListener('click',()=>download('crm-sicherung.json',exportBackup(rows),'application/json'));
$('crm-csv').addEventListener('click',()=>download('crm-pipeline.csv',pipelineCsv(rows),'text/csv'));
$('crm-clear').addEventListener('click',()=>{if(!confirm('Alle lokal gespeicherten Vorgänge löschen?'))return;rows=[];revision++;reset();render();status(saved?'Lokale Daten gelöscht.':'Aktuelle Liste geleert.');});
$('crm-import').addEventListener('change',async e=>{const f=e.target.files[0],ticket=revision;if(!f)return;try{if(f.size>500000)throw Error();const next=importBackup(await f.text());if(ticket!==revision)throw Error();if(rows.length&&!confirm('Lokale Vorgänge durch Sicherung ersetzen?'))return;rows=next;revision++;reset();render();status('Sicherung geprüft und übernommen.');}catch{status('Import ungültig oder Daten geändert. Bestehende Daten unverändert.');}finally{e.target.value='';}});
window.addEventListener('beforeunload',e=>{if(!saved){e.preventDefault();e.returnValue='';}});
{$('crm-date').value=localToday();const l=store.load();if(l.value)rows=l.value;render();status(l.ok?(l.value?'Lokal gespeicherte Vorgänge geladen ('+l.value.length+').':''):l.error);}
mountHandoff({program:'crm',collect:()=>handoffPayload(rows,$('crm-date').value)});
