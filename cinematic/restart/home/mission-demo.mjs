// Public, local examples only. Reuse the published calculation core.
const examples=Object.freeze({
 ramp:{title:'Lieferung prüfen',capability:'logistics.ramp.analysis',input:{planned:480,arrival:490,start:505,end:540}},
 margin:{title:'Produkt kalkulieren',capability:'commerce.margin.analysis',input:{netRevenueCents:5900,variableCostCents:1600,fixedCostCents:80000,units:20}},
 roi:{title:'Automatisierung bewerten',capability:'automation.roi.analysis',input:{minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000}}
});
const money=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export function runExample(id,calculate){
 if(!Object.hasOwn(examples,id)||typeof calculate!=='function')throw Error('Unbekannter Beispielauftrag');
 const example=examples[id],r=calculate(example.capability,{...example.input});
 let lines;
 if(id==='ramp')lines=['Termin 08:00, Ankunft 08:10, Beginn 08:25, Ende 09:00','Terminabweichung: '+r.delayMinutes+' min','Wartezeit: '+r.waitMinutes+' min','Abfertigung: '+r.handlingMinutes+' min'];
 if(id==='margin')lines=['20 Stück, 59 € Nettoerlös und 16 € variable Kosten je Stück; 800 € Fixkosten','Deckungsbeitrag: '+money(r.contributionCents),'Ergebnis vor Steuern: '+money(r.resultBeforeTaxCents)];
 if(id==='roi')lines=['5 min × 300 Vorgänge; 40 €/h, 790 € Einrichtung, 0 € angenommene Monatskosten','Zeitwert: '+money(r.estimatedTimeValueCents)+' pro Monat','Zeit: '+r.minutesSavedPerMonth/60+' h pro Monat','Rechnerische Amortisation: '+(r.paybackMonths===null?'nicht erreichbar':r.paybackMonths+' Monate')];
 return {title:example.title,lines,notice:'Synthetische Beispieldaten. Lokale Berechnung, keine garantierte Einsparung oder externe Aktion.'};
}
export function formatReport(result){return ['MASCHINE OS – '+result.title,...result.lines,result.notice].join('\n')+'\n'}
export function mountMissionDemo(root,load=()=>import('../programs/program-logic.mjs')){
 const choice=root.querySelector('select'),run=root.querySelector('[data-mission-run]'),output=root.querySelector('[data-mission-output]'),download=root.querySelector('[data-mission-download]');
 if(!choice||!run||!output||!download)return;
 let current=null,revision=0;
 const reset=()=>{revision++;current=null;download.disabled=true;run.disabled=false;output.textContent='Beispiel wählen und lokal berechnen.'};
 choice.addEventListener('change',reset);
 run.addEventListener('click',async()=>{
  const seq=++revision,id=choice.value;current=null;download.disabled=true;run.disabled=true;output.textContent='Berechnung läuft …';
  try{const {calculate}=await load();const result=runExample(id,calculate);if(seq!==revision)return;current=result;output.textContent=formatReport(result);download.disabled=false}
  catch{if(seq===revision)output.textContent='Berechnung nicht verfügbar. Öffnen Sie das jeweilige Programm.'}
  finally{if(seq===revision)run.disabled=false}
 });
 download.addEventListener('click',()=>{
  if(!current)return;
  const url=URL.createObjectURL(new Blob([formatReport(current)],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download='maschine-os-beispielbericht.txt';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 });
 reset();
}
if(typeof document!=='undefined')for(const root of document.querySelectorAll('[data-mission-demo]'))mountMissionDemo(root);
