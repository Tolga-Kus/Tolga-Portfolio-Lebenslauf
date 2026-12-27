import {calculate,calculateRamp} from './program-logic.mjs';
const money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
function cents(value){if(typeof value!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(value))throw Error('Bitte Eurobeträge mit höchstens zwei Nachkommastellen eingeben.');const [whole,fraction='']=value.split('.');return Number(whole)*100+Number(fraction.padEnd(2,'0'));}
function integer(value){if(typeof value!=='string'||!/^\d{1,9}$/.test(value))throw Error('Bitte ganze Zahlen eingeben.');return Number(value);}
export function evaluate(mode,fields){
 if(mode==='ramp'){
  const r=calculateRamp({id:'DEMO-001',planned:fields.planned,arrival:fields.arrival,start:fields.start,end:fields.end});
  return 'Terminabweichung: '+r.delayMinutes+' min (negativ = früh)\nWartezeit: '+r.waitMinutes+' min\nAbfertigung: '+r.handlingMinutes+' min';
 }
 if(mode==='margin'){
  const r=calculate('commerce.margin.analysis',{netRevenueCents:cents(fields.netRevenueCents),variableCostCents:cents(fields.variableCostCents),fixedCostCents:cents(fields.fixedCostCents),units:integer(fields.units)});
  return 'Nettoerlös: '+money(r.revenueCents)+'\nVariable Kosten: '+money(r.variableCostCents)+'\nDeckungsbeitrag: '+money(r.contributionCents)+'\nErgebnis vor Steuern: '+money(r.resultBeforeTaxCents);
 }
 if(mode==='roi'){
  const r=calculate('automation.roi.analysis',{minutesSaved:integer(fields.minutesSaved),runsPerMonth:integer(fields.runsPerMonth),hourlyCents:cents(fields.hourlyCents),monthlyCostCents:cents(fields.monthlyCostCents),setupCents:cents(fields.setupCents)});
  return 'Zeitersparnis pro Monat: '+(r.minutesSavedPerMonth/60).toLocaleString('de-DE',{maximumFractionDigits:2})+' h\nKalkulatorischer Zeitwert: '+money(r.estimatedTimeValueCents)+'\nZeitwert abzüglich Monatskosten: '+money(r.estimatedNetValueCents)+'\nRechnerische Amortisation: '+(r.paybackMonths===null?'nicht erreichbar bei diesen Annahmen':r.paybackMonths.toLocaleString('de-DE')+' Monate');
 }
 throw Error('Unbekanntes Werkzeug.');
}
if(typeof document!=='undefined'){
 for(const mode of ['ramp','margin','roi']){
  const form=document.getElementById(mode),output=document.getElementById(mode+'-result');
  const run=()=>{try{output.textContent=evaluate(mode,Object.fromEntries(new FormData(form)));}catch{output.textContent='Eingaben ungültig. Bitte Beträge, Mengen und die zeitliche Reihenfolge prüfen.';}};
  form.addEventListener('submit',e=>{e.preventDefault();run()});
  form.addEventListener('input',()=>{output.textContent='Eingaben geändert – bitte neu berechnen.';});
  run();
 }
}
