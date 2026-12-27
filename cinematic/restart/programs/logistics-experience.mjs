// Reuse the published, pure RampenControl implementation. No network or persistence.
import {demoRows,summarize,exportCsv} from '../programs/ramp-register.mjs';
const $=id=>document.getElementById(id);
const source=demoRows(),data=summarize(source);
const buttons=[...document.querySelectorAll('[data-dock]')];
let index=0;
function render(){
 const row=data.rows[index],target=Number($('target').value);
 const gain=r=>Math.max(0,r.waitMinutes-target);
 $('handover-link').href='../programs/logistics-workbench.html?demoRamp='+encodeURIComponent(row.id)+'#shift';
 $('delivery-id').textContent=row.id;$('delay').textContent=(row.delayMinutes>0?'+':'')+row.delayMinutes+' Min.';
 $('wait').textContent=row.waitMinutes+' Min.';$('handling').textContent=row.handlingMinutes+' Min.';
 $('recommendation').textContent=row.waitMinutes>=30?'Prüfhinweis: Wartezeit ab 30 Minuten. Rampenbelegung und Personalplanung untersuchen.':'Wartezeit unter 30 Minuten. Ablauf dokumentieren.';
 $('target-value').textContent=String(target);$('gain').textContent=gain(row)+' Min.';
 $('count').textContent=data.count;$('late').textContent=data.late;$('total-wait').textContent=data.totalWait+' Min.';
 $('total-gain').textContent=data.rows.reduce((n,r)=>n+gain(r),0)+' Min.';
 for(const [i,b] of buttons.entries())b.setAttribute('aria-pressed',String(i===index));
}
for(const [i,b] of buttons.entries())b.addEventListener('click',()=>{index=i;render();});
$('target').addEventListener('input',render);
$('export').addEventListener('click',()=>{
 const url=URL.createObjectURL(new Blob(['\ufeff',exportCsv(source)],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='rampencontrol-erlebnisdemo.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 $('export-status').textContent='CSV-Ausgangsdaten zum Import in RampenControl bereitgestellt.';
});
render();
