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

// Explicit local inbound workflow. Numeric-only, unambiguous grammar; never turns model text into an external action.
export function parseInboundCommand(value){
 if(typeof value!=='string'||value.length>160)return null;
 const q=value.trim().toLocaleLowerCase('de-DE').replace(/\s+/g,' ');
 const m=/^wareneingang\s+(\d{1,6})\s+erwartet,?\s+(\d{1,6})\s+erhalten,?\s+davon\s+(\d{1,6})\s+beschädigt\s*;\s*klärfall\s+und\s+übergabe[.!?]?$/.exec(q);
 return m?{expected:m[1],received:m[2],damaged:m[3]}:null;
}
export function inboundQuantities(input){
 const expected=integer(input.expected),received=integer(input.received),damaged=integer(input.damaged);
 if([expected,received,damaged].some(n=>n>100000)||damaged>received||expected===0)throw Error('Mengen prüfen. Beschädigt ist Teil der erhaltenen Menge; Soll muss positiv sein.');
 return {expected,received,damaged,good:received-damaged,missing:Math.max(0,expected-received),excess:Math.max(0,received-expected)};
}
export async function buildInboundDraft(fields,load=()=>import('../programs/logistics-workbench.mjs')){
 const q=inboundQuantities(fields),core=await load();
 const needsReview=q.missing>0||q.excess>0||q.damaged>0;
 if(!needsReview)throw Error('Keine Mengenabweichung oder Beschädigung. Kein Klärfall erforderlich.');
 const note='Soll '+q.expected+', Ist '+q.received+', fehlend '+q.missing+', Mehrmenge '+q.excess+', beschädigt '+q.damaged+', unbeschädigt '+q.good+'. Belege und Zuständigkeit prüfen; keine automatische Buchung.';
 const result=core.validateRecord('returns',{id:fields.id,sku:fields.sku,expected:q.expected,received:q.received,damaged:q.damaged,reason:q.damaged?'damage':'quantity',note,state:'review'});
 const shift=core.validateRecord('shift',{id:'SH-'+fields.id,day:fields.day,shift:fields.shift,category:'incident',priority:'high',team:'inbound',note:'Klärfall '+fields.id+': '+note,state:'open'});
 const backup=core.exportBackup({shift:[shift],returns:[result]});
 return {quantities:q,shift,returnCase:result,backup,externalExecution:false,mode:'local_draft'};
}
export function mountInboundWorkflow(parent){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.hidden=true;panel.setAttribute('aria-label','Lokaler Wareneingang mit Klärfall');parent.append(panel);
 let revision=0;
 return {select(id,preset){
  const current=++revision;panel.replaceChildren();panel.hidden=id!=='logistics';if(panel.hidden)return;
  const title=mk('h3','Wareneingang: prüfen, Klärfall und Übergabe vorbereiten'),notice=mk('p','Nur fiktive oder nicht vertrauliche Daten. Kein ERP, keine Buchung, keine automatische Speicherung.');panel.append(title,notice);
  const form=mk('form'),output=mk('p');output.setAttribute('role','status');
  const fields={};for(const [key,label,value,type] of [
   ['expected','Erwartet',preset?.expected??'24','number'],['received','Erhalten',preset?.received??'22','number'],['damaged','Davon beschädigt',preset?.damaged??'1','number'],
   ['id','Klärfall-ID (max. 37 Zeichen)','WE-DEMO-001','text'],['sku','Artikel-ID (Beispieldaten)','ART-DEMO','text'],['day','Übergabedatum','','date'],['shift','Übernehmende Schicht','','select']
  ]){
   const wrap=mk('label',label),el=mk(type==='select'?'select':'input');el.name=key;el.required=true;el.setAttribute('aria-label',label);
   if(type==='select'){for(const [v,t] of [['','Bitte auswählen'],['early','Früh'],['late','Spät'],['night','Nacht']]){const o=mk('option',t);o.value=v;el.append(o)}}
   else{el.type=type;if(type==='number'){el.min=key==='expected'?'1':'0';el.max='100000';el.step='1'}else if(type==='text'){el.maxLength=key==='id'?37:40}}
   el.value=value;fields[key]=el;wrap.append(el);form.append(wrap);
  }
  const calculate=mk('button','Mengen prüfen'),prepare=mk('button','Klärfall und Übergabe vorbereiten'),reviewLabel=mk('label','Entwürfe geprüft; lokal exportieren'),review=mk('input'),download=mk('button','JSON-Sicherung herunterladen'),detail=mk('p');
  calculate.type=download.type='button';prepare.type='submit';review.type='checkbox';review.disabled=true;download.disabled=true;reviewLabel.prepend(review);
  form.append(calculate,prepare);panel.append(form,output,detail,reviewLabel,download);
  let generation=0,prepared=null;
  const collect=()=>Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value]));
  const summarize=q=>'Fehlmenge: '+q.missing+' · Beschädigt: '+q.damaged+' · Unbeschädigt: '+q.good+' · Mehrmenge: '+q.excess;
  function reset(){generation++;prepared=null;review.checked=false;review.disabled=true;download.disabled=true;detail.textContent='';prepare.disabled=false}
  form.oninput=()=>{reset();output.textContent='Angaben geändert – bitte prüfen.'};
  calculate.onclick=()=>{reset();try{output.textContent=summarize(inboundQuantities(collect()))}catch(e){output.textContent=e.message}};
  form.onsubmit=async e=>{e.preventDefault();reset();const run=generation;prepare.disabled=true;output.textContent='Entwürfe werden lokal geprüft …';try{const result=await buildInboundDraft(collect());if(current!==revision||run!==generation)return;prepared=result;output.textContent=summarize(result.quantities);detail.textContent='Entwurf '+result.returnCase.id+' und Schichtübergabe '+result.shift.id+' ('+result.shift.day+'). '+result.shift.note;review.disabled=false}catch(e){if(current===revision&&run===generation)output.textContent=String(e.message).slice(0,160)}finally{if(current===revision&&run===generation)prepare.disabled=false}};
  review.onchange=()=>{download.disabled=!prepared||!review.checked};
  download.onclick=()=>{if(current!==revision||!prepared||!review.checked)return;const url=URL.createObjectURL(new Blob([prepared.backup],{type:'application/json'}));const a=mk('a');a.href=url;a.download='wareneingang-auswertung.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);detail.textContent='Lokale Sicherung erstellt. Im Logistik-Arbeitsplatz importieren, prüfen und bearbeiten. Kein Auftrag versendet.'};
  if(preset)calculate.onclick();
 }};
}
