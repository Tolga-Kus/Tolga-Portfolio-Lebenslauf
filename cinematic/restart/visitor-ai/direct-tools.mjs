// V131: deterministic adapters to the existing public tools. No server, model, storage or effects.
const field=(key,label,value,kind='integer')=>Object.freeze({key,label,value,kind});
export const directTools=Object.freeze({
 ramp:Object.freeze({fields:Object.freeze([field('planned','Liefertermin (UTC)','2026-12-15T08:00','datetime'),field('arrival','Ankunft (UTC)','2026-12-15T08:10','datetime'),field('start','Entladebeginn (UTC)','2026-12-15T08:25','datetime'),field('end','Entladeende (UTC)','2026-12-15T09:00','datetime')]),explanation:'Terminabweichung = Ankunft minus Termin; Wartezeit = Entladebeginn minus Ankunft; Abfertigung = Entladeende minus Entladebeginn.'}),
 margin:Object.freeze({fields:Object.freeze([field('netRevenueCents','Nettoerlös je Stück (€)','59','money'),field('variableCostCents','Variable Stückkosten (€)','16','money'),field('fixedCostCents','Fixkosten (€)','800','money'),field('units','Stückzahl','20')]),explanation:'Deckungsbeitrag = Nettoerlös minus variable Kosten. Ergebnis vor Steuern = Deckungsbeitrag minus Fixkosten.'}),
 roi:Object.freeze({fields:Object.freeze([field('minutesSaved','Minutenersparnis je Vorgang','5'),field('runsPerMonth','Vorgänge im Monat','300'),field('hourlyCents','Stundenwert (€)','40','money'),field('monthlyCostCents','Monatskosten (€)','0','money'),field('setupCents','Einrichtungskosten (€)','790','money')]),explanation:'Zeitwert = eingesparte Stunden × Stundenwert. Amortisation = Einrichtungskosten / positiver monatlicher Nettozeitwert. Keine garantierte Einsparung.'})
});
const own=(o,k)=>Object.hasOwn(o,k);
function integer(v){if(typeof v!=='string'||!/^\d{1,9}$/.test(v))throw Error('Ganze Zahl erforderlich.');return Number(v)}
function cents(v){if(typeof v!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(v))throw Error('Eurobetrag mit maximal zwei Nachkommastellen erforderlich.');const [w,f='']=v.split('.');return Number(w)*100+Number(f.padEnd(2,'0'));}
const euro=n=>(n/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export async function executeDirectTool(id,input,load=()=>import('../programs/program-logic.mjs')){
 if(typeof id!=='string'||!own(directTools,id)||!input||typeof input!=='object'||Array.isArray(input))throw Error('Unbekanntes lokales Werkzeug.');
 const spec=directTools[id];
 if(Object.keys(input).length!==spec.fields.length||spec.fields.some(f=>!own(input,f.key)||typeof input[f.key]!=='string'||input[f.key].length>40))throw Error('Eingaben unvollständig oder ungültig.');
 const core=await load();
 let result,summary;
 if(id==='ramp'){
  result=core.calculateRamp({id:'JARVIS-DEMO',...input});
  summary='Terminabweichung: '+result.delayMinutes+' min; Wartezeit: '+result.waitMinutes+' min; Abfertigung: '+result.handlingMinutes+' min.';
 }else{
  const args=Object.fromEntries(spec.fields.map(f=>[f.key,f.kind==='money'?cents(input[f.key]):integer(input[f.key])]));
  result=core.calculate(id==='margin'?'commerce.margin.analysis':'automation.roi.analysis',args);
  summary=id==='margin'?'Nettoerlös: '+euro(result.revenueCents)+'; variable Kosten: '+euro(result.variableCostCents)+'; Deckungsbeitrag: '+euro(result.contributionCents)+'; Ergebnis vor Steuern: '+euro(result.resultBeforeTaxCents)+'.':'Zeitersparnis: '+(result.minutesSavedPerMonth/60).toLocaleString('de-DE',{maximumFractionDigits:2})+' h/Monat; kalkulatorischer Zeitwert: '+euro(result.estimatedTimeValueCents)+'; Nettozeitwert: '+euro(result.estimatedNetValueCents)+'; Amortisation: '+(result.paybackMonths===null?'nicht erreichbar':result.paybackMonths+' Monate')+'.';
 }
 return {id,result,summary,explanation:spec.explanation,mode:'local_calculation',externalExecution:false};
}
export function mountDirectTools(parent){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.hidden=true;panel.setAttribute('aria-label','Jarvis direkte Programmausführung');parent.append(panel);
 let revision=0;
 return {select(id){
  const current=++revision;panel.replaceChildren();panel.hidden=true;
  if(!own(directTools,id))return;
  const spec=directTools[id],form=mk('form'),note=mk('p','Eigene Werte eingeben oder Testdaten verwenden. Alles wird lokal berechnet.');
  panel.hidden=false;panel.append(mk('h3','Direkt in Jarvis ausführen'),note,form);
  const fields={};
  for(const f of spec.fields){
   const label=mk('label',f.label),input=mk('input');input.name=f.key;input.type=f.kind==='datetime'?'datetime-local':'number';input.required=true;input.value=f.value;input.setAttribute('aria-label',f.label);
   if(f.kind!=='datetime'){input.min='0';input.step=f.kind==='money'?'0.01':'1';input.max='1000000000';}
   fields[f.key]=input;label.append(input);form.append(label);
  }
  const submit=mk('button','Jetzt berechnen'),output=mk('p');submit.type='submit';output.setAttribute('role','status');
  form.append(submit);panel.append(output,mk('p',spec.explanation));
  let generation=0;
  form.oninput=()=>{generation++;submit.disabled=false;output.textContent='Werte geändert – bitte erneut berechnen.'};
  form.onsubmit=async e=>{e.preventDefault();const run=++generation;submit.disabled=true;output.textContent='Berechnung läuft …';
   try{const response=await executeDirectTool(id,Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])));if(current===revision&&run===generation)output.textContent=response.summary}
   catch{if(current===revision&&run===generation)output.textContent='Ungültige Eingaben. Bitte Beträge, Mengen und zeitliche Reihenfolge prüfen.'}
   finally{if(current===revision&&run===generation)submit.disabled=false}
  };
 }};
}
