// V118: bounded deterministic workflow runner. No network, eval, scheduler or external action.
import {calculate} from './program-logic.mjs';
import {summarize} from './ramp-register.mjs';
import {metrics} from './logistics-workbench.mjs';
const types=['ramp','margin','roi','handover','condition','review','report'];
const idOk=s=>typeof s==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>own(v,k));
const fail=()=>{throw Error('Ungültiger Workflow.');};
const outputs={ramp:['count','late','waiting','averageWait','averageHandling','totalWait'],margin:['revenueCents','variableCostCents','contributionCents','resultBeforeTaxCents'],roi:['minutesSavedPerMonth','estimatedTimeValueCents','estimatedNetValueCents','paybackMonths'],handover:['shiftTotal','shiftOpen','urgentOpen','returnsTotal','returnsOpen','received','damaged','shortage','excess']};
export const LABELS=Object.freeze({ramp:'Lieferkennzahlen',margin:'Deckungsbeitrag',roi:'Automatisierungs-ROI',handover:'Schicht und Retouren',condition:'Bedingung',review:'Manuelle Freigabe',report:'Bericht'});
function calculateStep(type,input){
 if(type==='ramp'){
  if(!exact(input,['rows','day','waitLimit']))fail();
  const {rows,...stats}=summarize(input.rows,{day:input.day,waitLimit:input.waitLimit});return stats;
 }
 if(type==='handover')return metrics(input);
 if(type==='margin')return calculate('commerce.margin.analysis',input);
 if(type==='roi')return calculate('automation.roi.analysis',input);
 fail();
}
export function validateWorkflow(w){
 if(!exact(w,['version','name','trigger','steps'])||w.version!==1||typeof w.name!=='string'||!w.name.trim()||w.name.length>100||/[\u0000-\u001f]/.test(w.name)||w.trigger!=='manual'||!Array.isArray(w.steps)||w.steps.length<1||w.steps.length>12)fail();
 const prior=new Map();
 for(const step of w.steps){
  if(!exact(step,['id','type','input'])||!idOk(step.id)||prior.has(step.id)||!types.includes(step.type)||!plain(step.input))fail();
  const {type,input}=step;
  if(own(outputs,type))calculateStep(type,input);
  else if(type==='condition'){
   if(!exact(input,['source','field','operator','value'])||!prior.has(input.source)||!own(outputs,prior.get(input.source))||!outputs[prior.get(input.source)].includes(input.field)||!['gt','gte','lt','lte','eq'].includes(input.operator)||typeof input.value!=='number'||!Number.isFinite(input.value)||Math.abs(input.value)>1e15)fail();
  }else if(type==='review'){
   if(!exact(input,['note'])||typeof input.note!=='string'||!input.note.trim()||input.note.length>300||/[\u0000-\u001f]/.test(input.note))fail();
  }else if(!exact(input,[]))fail();
  prior.set(step.id,type);
 }
 if(w.steps.at(-1).type!=='report'||w.steps.filter(s=>s.type==='report').length!==1)fail();
 return JSON.parse(JSON.stringify(w));
}
const compare=(a,op,b)=>({gt:()=>a>b,gte:()=>a>=b,lt:()=>a<b,lte:()=>a<=b,eq:()=>a===b})[op]();
export function runWorkflow(workflow,approvedIds=[]){
 const w=validateWorkflow(workflow);
 if(!Array.isArray(approvedIds)||new Set(approvedIds).size!==approvedIds.length||approvedIds.some(id=>!w.steps.some(s=>s.id===id&&s.type==='review')))fail();
 const results=[],byId=new Map();
 for(const s of w.steps){
  const record={id:s.id,type:s.type,status:'completed',output:null};
  try{
   if(own(outputs,s.type))record.output=calculateStep(s.type,s.input);
   else if(s.type==='condition'){
    const actual=byId.get(s.input.source)?.[s.input.field];
    if(typeof actual!=='number'||!Number.isFinite(actual))throw Error('Keine numerische Kennzahl verfügbar.');
    const passed=compare(actual,s.input.operator,s.input.value);
    record.output={actual,passed};
    if(!passed){record.status='condition_stopped';results.push(record);return {status:'condition_stopped',results};}
   }else if(s.type==='review'){
    if(!approvedIds.includes(s.id)){record.status='awaiting_review';record.output={note:s.input.note};results.push(record);return {status:'awaiting_review',results};}
    record.output={approved:true,note:s.input.note};
   }else record.output={workflow:w.name,completedSteps:results.length,externalExecution:false,mode:'local_calculation',records:results.map(r=>({...r}))};
   byId.set(s.id,record.output);results.push(record);
  }catch{record.status='failed';results.push(record);return {status:'failed',results};}
 }
 return {status:'completed',results};
}
export function readWorkflow(s){if(typeof s!=='string'||s.length>250000)fail();return validateWorkflow(JSON.parse(s.replace(/^\ufeff/,'')));}
export function demoWorkflow(){
 return {version:1,name:'Wareneingang und Wirtschaftlichkeit',trigger:'manual',steps:[
 {id:'lieferung',type:'ramp',input:{rows:[{id:'L-001',planned:'2026-12-15T08:00',arrival:'2026-12-15T08:10',start:'2026-12-15T08:40',end:'2026-12-15T09:00'}],day:'',waitLimit:20}},
 {id:'grenze',type:'condition',input:{source:'lieferung',field:'averageWait',operator:'gte',value:20}},
 {id:'wirtschaftlichkeit',type:'roi',input:{minutesSaved:5,runsPerMonth:300,hourlyCents:4000,monthlyCostCents:0,setupCents:79000}},
 {id:'pruefung',type:'review',input:{note:'Kennzahlen und Annahmen vor Weitergabe fachlich prüfen.'}},
 {id:'bericht',type:'report',input:{}}]};
}
// MASCHINE OS draft handoff: validated workflow + last local run status. No execution in MOS.
export function handoffPayload(workflow,result=null){
 const w=validateWorkflow(workflow);
 return {goal:'Workflow-Entwurf „'+w.name.trim()+'“ ('+w.steps.length+' Schritte) in Maschine OS als Automatisierungsentwurf vorbereiten (nur Entwurf, keine Ausführung).',input:{workflow:{name:w.name,trigger:w.trigger,steps:w.steps.map(s=>({id:s.id,type:s.type,input:s.input}))},lastLocalRun:result&&typeof result.status==='string'?{status:result.status,steps:(result.results||[]).map(r=>({id:r.id,status:r.status}))}:null}};
}

// Plain-language templates compile into the same validated local workflow.
// No parallel runner, no new authority; every guided template has explicit review.
const field=(key,label,type,value,extra={})=>Object.freeze({key,label,type,value,...extra});
const num=(key,label,value,max,decimal=false)=>field(key,label,'number',value,{min:'0',max:String(max),step:decimal?'0.01':'1'});
export const GUIDED_GOALS=Object.freeze([
 {id:'delivery',label:'Wareneingang prüfen',description:'Wartezeit, Verspätung und Entladung einer Lieferung auswerten.',fields:[field('planned','Geplanter Liefertermin (UTC)','datetime-local','2026-12-15T08:00'),field('arrival','Tatsächliche Ankunft (UTC)','datetime-local','2026-12-15T08:10'),field('start','Beginn der Entladung (UTC)','datetime-local','2026-12-15T08:40'),field('end','Ende der Entladung (UTC)','datetime-local','2026-12-15T09:00'),num('limit','Wartezeit-Grenze in Minuten','20',1440)]},
 {id:'earnings',label:'Ertrag berechnen',description:'Preis, Kosten und Stückzahl in Euro eingeben und Ergebnis prüfen.',fields:[num('price','Nettoverkaufspreis je Stück (€)','59',1000000,true),num('cost','Variable Kosten je Stück (€)','16',1000000,true),num('fixed','Fixkosten insgesamt (€)','800',10000000,true),num('units','Verkaufsmenge','20',100000)]},
 {id:'savings',label:'Automatisierung bewerten',description:'Zeitersparnis und kalkulatorischen Nutzen einer Automatisierung berechnen.',fields:[num('minutes','Minutenersparnis je Vorgang','5',1440),num('runs','Vorgänge im Monat','300',100000),num('hourly','Stundenwert (€)','40',10000,true),num('monthly','Monatliche Kosten (€)','0',10000000,true),num('setup','Einrichtungskosten (€)','790',10000000,true)]},
 {id:'handover',label:'Schicht und Abweichungen prüfen',description:'Eine offene Übergabeaufgabe und eine synthetische Retouren- oder Mengenabweichung auswerten.',fields:[field('day','Tag','date','2026-12-15'),field('shift','Schicht','select','early',{options:[['early','Früh'],['late','Spät'],['night','Nacht']]}),field('priority','Dringlichkeit','select','urgent',{options:[['normal','Normal'],['high','Hoch'],['urgent','Dringend']]}),field('note','Offene Aufgabe','text','Rampe prüfen',{maxLength:500}),num('expected','Erwartete Menge','24',100000),num('received','Erhaltene Menge','22',100000),num('damaged','Davon beschädigt','1',100000)]}
].map(g=>Object.freeze({...g,fields:Object.freeze(g.fields)})));
const guidedInt=s=>{if(typeof s!=='string'||!/^\d{1,8}$/.test(s))fail();return Number(s);};
const guidedCents=s=>{if(typeof s!=='string'||!/^\d{1,8}(?:\.\d{1,2})?$/.test(s))fail();const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));};
export function guidedWorkflow(goal,values){
 const g=GUIDED_GOALS.find(x=>x.id===goal);if(!g||!exact(values,g.fields.map(f=>f.key)))fail();
 let type,input;
 if(goal==='delivery'){
  type='ramp';input={rows:[{id:'GUIDED-001',planned:values.planned,arrival:values.arrival,start:values.start,end:values.end}],day:'',waitLimit:guidedInt(values.limit)};
 }else if(goal==='earnings'){
  type='margin';input={netRevenueCents:guidedCents(values.price),variableCostCents:guidedCents(values.cost),fixedCostCents:guidedCents(values.fixed),units:guidedInt(values.units)};
 }else if(goal==='savings'){
  type='roi';input={minutesSaved:guidedInt(values.minutes),runsPerMonth:guidedInt(values.runs),hourlyCents:guidedCents(values.hourly),monthlyCostCents:guidedCents(values.monthly),setupCents:guidedCents(values.setup)};
 }else if(goal==='handover'){
  type='handover';input={shift:[{id:'GUIDED-SHIFT-001',day:values.day,shift:values.shift,category:'handover',priority:values.priority,team:'inbound',note:values.note,state:'open'}],returns:[{id:'GUIDED-RETURN-001',sku:'TEST-ARTIKEL',expected:guidedInt(values.expected),received:guidedInt(values.received),damaged:guidedInt(values.damaged),reason:'quantity',note:'Synthetische Mengenprüfung',state:'review'}]};
 }
 return validateWorkflow({version:1,name:g.label,trigger:'manual',steps:[{id:'auswertung',type,input},{id:'pruefung',type:'review',input:{note:'Werte und Annahmen fachlich prüfen. Nur lokale Berechnung, keine externe Aktion.'}},{id:'bericht',type:'report',input:{}}]});
}

// Printable A4 report for the exact completed local run. The caller must pass
// the canonical workflow snapshot captured at evaluation time, never a later edit.
const reportEscape=v=>String(v).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const REPORT_METRICS=Object.freeze({count:'Lieferungen',late:'Verspätet',waiting:'Wartezeit-Grenze erreicht',averageWait:'Durchschnittliche Wartezeit (Min.)',averageHandling:'Durchschnittliche Entladung (Min.)',totalWait:'Gesamte Wartezeit (Min.)',revenueCents:'Kalkulierter Nettoerlös',variableCostCents:'Variable Kosten',contributionCents:'Deckungsbeitrag',resultBeforeTaxCents:'Ergebnis vor Steuern',minutesSavedPerMonth:'Minutenersparnis pro Monat',estimatedTimeValueCents:'Kalkulatorischer Zeitwert',estimatedNetValueCents:'Zeitwert abzüglich Monatskosten',paybackMonths:'Rechnerische Amortisation (Monate)',shiftTotal:'Übergabeaufgaben',shiftOpen:'Offene Aufgaben',urgentOpen:'Dringende offene Aufgaben',returnsTotal:'Retourenvorgänge',returnsOpen:'Offene Retouren',received:'Erhaltene Menge',damaged:'Beschädigte Menge',shortage:'Fehlmenge',excess:'Mehrmenge'});
const fmtReport=(k,v)=>v===null?'Nicht erreichbar':typeof v==='number'?(k.endsWith('Cents')?(v/100).toLocaleString('de-DE',{style:'currency',currency:'EUR'}):v.toLocaleString('de-DE',{maximumFractionDigits:2})):String(v);
const dlReport=pairs=>'<dl>'+pairs.map(([label,value])=>'<div><dt>'+reportEscape(label)+'</dt><dd>'+reportEscape(value)+'</dd></div>').join('')+'</dl>';
const pReport=v=>'<p>'+reportEscape(v)+'</p>';
const euroReport=v=>fmtReport('amountCents',v);
const previewRows=(rows,render)=>'<ul>'+rows.slice(0,10).map(r=>'<li>'+reportEscape(render(r))+'</li>').join('')+'</ul>'+(rows.length>10?pReport('Auszug: 10 von '+rows.length+' Einträgen. Der vollständige Eingabestand ist im separat gespeicherten Ablauf enthalten.'):'');
const operatorLabels={gt:'größer als',gte:'mindestens',lt:'kleiner als',lte:'höchstens',eq:'gleich'};
const shiftLabels={early:'Früh',late:'Spät',night:'Nacht',normal:'Normal',high:'Hoch',urgent:'Dringend',open:'Offen',working:'In Arbeit',done:'Erledigt',review:'In Prüfung',resolved:'Abgeschlossen'};
function renderReportStep(s,r){
 const i=s.input,o=r.output,metrics=()=>dlReport(Object.entries(o).filter(([k])=>Object.hasOwn(REPORT_METRICS,k)).map(([k,v])=>[REPORT_METRICS[k],fmtReport(k,v)]));
 if(s.type==='ramp')return pReport('Wartezeit = Entladebeginn minus Ankunft; Verspätung = Ankunft minus Termin. Alle Zeiten UTC.')+
  dlReport([['Wartezeit-Grenze (Min.)',i.waitLimit],['Filtertag',i.day||'Alle Tage'],['Eingetragene Lieferungen',i.rows.length]])+
  previewRows(i.rows,x=>x.id+' · Termin '+x.planned+' · Ankunft '+x.arrival+' · Beginn '+x.start+' · Ende '+x.end)+metrics();
 if(s.type==='margin')return dlReport([['Nettoverkaufspreis je Stück',euroReport(i.netRevenueCents)],['Variable Kosten je Stück',euroReport(i.variableCostCents)],['Fixkosten insgesamt',euroReport(i.fixedCostCents)],['Verkaufsmenge',fmtReport('units',i.units)]])+
  pReport('Nettoerlös = Preis × Menge; Deckungsbeitrag = Nettoerlös minus variable Kosten; Ergebnis vor Steuern = Deckungsbeitrag minus Fixkosten. Nur kalkulierte Werte, keine Steuerabrechnung.')+metrics();
 if(s.type==='roi')return dlReport([['Minutenersparnis je Vorgang',i.minutesSaved],['Vorgänge im Monat',i.runsPerMonth],['Stundenwert',euroReport(i.hourlyCents)],['Monatliche Kosten',euroReport(i.monthlyCostCents)],['Einrichtungskosten',euroReport(i.setupCents)]])+
  pReport('Monatliche Minuten = Minuten je Vorgang × Vorgänge; Zeitwert = Stunden × Stundenwert. Amortisation = Einrichtungskosten / positiver monatlicher Nettozeitwert. Modellannahmen, keine gemessenen Einsparungen.')+metrics();
 if(s.type==='handover')return pReport('Offene Aufgaben und Retouren aus den eingegebenen Testdaten. Fehlmenge = erwartete minus erhaltene Menge, soweit positiv; Mehrmenge umgekehrt. Beschädigt wird separat gezählt.')+
  pReport('Schichtaufgaben: '+i.shift.length)+previewRows(i.shift,x=>x.id+' · '+x.day+' · '+(shiftLabels[x.shift]||x.shift)+' · '+(shiftLabels[x.priority]||x.priority)+' · '+(shiftLabels[x.state]||x.state)+' · '+x.note)+
  pReport('Retouren: '+i.returns.length)+previewRows(i.returns,x=>x.id+' · '+x.sku+' · Soll '+x.expected+' · Ist '+x.received+' · Beschädigt '+x.damaged+' · '+(shiftLabels[x.state]||x.state)+' · '+x.note)+metrics();
 if(s.type==='condition')return dlReport([['Vorheriger Rechenschritt',i.source],['Kennzahl',REPORT_METRICS[i.field]||i.field],['Bedingung',operatorLabels[i.operator]+' '+fmtReport(i.field,i.value)],['Berechneter Wert',fmtReport(i.field,o.actual)],['Ergebnis',o.passed?'Erfüllt':'Nicht erfüllt']]);
 if(s.type==='review')return pReport(o.note)+pReport('Lokal als geprüft markiert. Kein Freigabe- oder Ausführungsnachweis.');
 return pReport(o.completedSteps+' vorherige Schritte abgeschlossen. Keine externe Ausführung, kein Versand oder Serverjob.');
}
async function reportDigest(text){
 const bytes=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return 'sha256:'+Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function printWorkflowReport(workflow,approvedIds,result,sourceSnapshot){
 const w=validateWorkflow(workflow),source=JSON.stringify(w,null,2);
 if(sourceSnapshot!==source||!result||result.status!=='completed')throw Error('Kein aktueller abgeschlossener Ablauf.');
 // Recalculate with the same validated local engine, not caller-supplied metrics.
 const calculated=runWorkflow(w,approvedIds);
 if(calculated.status!=='completed'||JSON.stringify(calculated)!==JSON.stringify(result)||calculated.results.at(-1)?.output?.externalExecution!==false)throw Error('Ergebnis oder Prüfung stimmt nicht mit dem aktuellen Ablauf überein.');
 const output=JSON.stringify(calculated,null,2);
 const [sourceSha,resultSha]=await Promise.all([reportDigest(source),reportDigest(output)]);
 const manual=w.steps.filter(s=>s.type==='review').length;
 const sections=w.steps.map((s,index)=>'<section><h2>'+String(index+1)+' · '+reportEscape(LABELS[s.type])+'</h2>'+renderReportStep(s,calculated.results[index])+'</section>').join('');
 return '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'; connect-src \'none\'"><title>Lokaler Ergebnisbericht – '+reportEscape(w.name)+'</title><style>'+
 ':root{font:16px/1.5 system-ui,sans-serif;color:#14243a;background:#eef3f8}*{box-sizing:border-box}body{margin:0}main{max-width:850px;margin:24px auto;padding:clamp(16px,5vw,36px);background:#fff;border:1px solid #aebccd}h1{font-size:clamp(24px,4vw,36px);line-height:1.2}h2{font-size:22px;border-bottom:1px solid #b1c3d6;padding-bottom:5px;margin:22px 0 12px}p,dd,li{overflow-wrap:anywhere}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:10px}dl div{padding:10px;border:1px solid #bcc9d7;break-inside:avoid}dt{font-weight:600}dd{margin:8px 0 0}li{margin:4px 0}.warning{padding:12px;border:2px solid #985634;background:#fff2e4;color:#542a12;font-weight:600}.source{font-size:12px;overflow-wrap:anywhere}footer{border-top:1px solid #9eb2c7;margin-top:24px;padding-top:12px}@media print{:root{background:white;color:black}main{margin:0;max-width:none;padding:0;border:0}h2{break-after:avoid}.warning{background:white}@page{size:A4;margin:16mm}}'+
 '</style></head><body><main><header><p>MASCHINE OS · Interner lokaler Bericht</p><h1>'+reportEscape(w.name)+'</h1><p class="warning">Nur lokale Berechnung mit Beispiel- oder eingegebenen Testdaten. Modellannahmen und kalkulierte Werte sind kein bestätigter Umsatz, Gewinn, Zahlungseingang oder gemessener Geschäftserfolg.</p><p>Keine externe Ausführung, keine Buchung, kein Versand, keine Veröffentlichung und kein Serverjob. '+(manual?manual+' lokale Prüfschritte wurden selbst markiert.':'Keine manuelle Prüfung definiert.')+' Auch QR-Prüfmarkierungen sind kein Nachweis echter Scans, erreichbarer Zieladressen oder Freigaben.</p></header>'+
 sections+'<footer><p class="source"><strong>Quellversion des aktuellen Ablaufs:</strong> '+reportEscape(sourceSha)+'</p><p class="source"><strong>Prüfsumme des neu berechneten Ergebnisses:</strong> '+reportEscape(resultSha)+'</p><p class="source">Die Hashes binden die jeweiligen lokalen JSON-Versionen; sie sind keine Signatur und kein externer Autorisierungsnachweis. Vollständige Eingaben und Ergebnisse können separat als JSON gesichert werden.</p></footer></main></body></html>';
}
