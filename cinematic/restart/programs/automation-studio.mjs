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
