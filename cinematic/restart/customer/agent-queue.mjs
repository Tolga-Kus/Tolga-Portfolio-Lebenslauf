import {mountNativeOrder} from './native-jarvis-ui.mjs';
// V85: feature-gated, tenant-scoped persistent advisory drafts, not an execution queue.
const project='https://nflwfylmyhyxsdozkkwy.supabase.co';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const domains=Object.freeze({logistics:'Logistik',office:'Verwaltung',sales:'Vertrieb',commerce:'E-Commerce',coding:'Softwareentwicklung',automation:'Automatisierung',marketing:'Marketing',quality:'Qualitätssicherung'});
const validGoal=v=>typeof v==='string'&&v.trim().length>0&&[...v].length<=1500&&!v.includes('\x00');
export function nextSlot(rows){
 const used=new Set(rows.map(r=>r.slot));for(let i=1;i<=100;i++)if(!used.has(i))return i;
 throw Error('100 gespeicherte Aufträge erreicht. Abgebrochene Entwürfe können Sie ausdrücklich entfernen.');
}
export function makeAgentQueueClient(config,transport=fetch){
 if(config?.agentQueue!==true||config.url!==project||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(config.key||''))throw Error('Dauerhafte Auftragsablage nicht freigeschaltet.');
 async function request(token,tenant,method,body=null,id=null,status=null){
  if(typeof token!=='string'||!token||!uuid.test(tenant||'')||id!==null&&!uuid.test(id))throw Error('Ungültiger Unternehmenszugang.');
  const q=new URLSearchParams({select:'id,tenant_id,slot,created_by,domain,goal,status,created_at',tenant_id:'eq.'+tenant,order:'created_at.desc,id.desc',limit:'100'});
  if(id)q.set('id','eq.'+id);
  if(status)q.set('status','eq.'+status);
  const response=await transport(project+'/rest/v1/customer_agent_orders?'+q,{method,headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error(response.status===409?'Auftragsslot inzwischen belegt. Bitte aktualisieren und erneut prüfen.':'Auftragsablage nicht verfügbar oder keine Berechtigung.');
  const rows=await response.json();
  if(!Array.isArray(rows)||rows.length>100||new Set(rows.map(x=>x?.slot)).size!==rows.length||new Set(rows.map(x=>x?.id)).size!==rows.length||rows.some(x=>x?.tenant_id!==tenant||!uuid.test(x.id||'')||!uuid.test(x.created_by||'')||!Number.isInteger(x.slot)||x.slot<1||x.slot>100||!Object.hasOwn(domains,x.domain)||!validGoal(x.goal)||!['draft','cancelled'].includes(x.status)||typeof x.created_at!=='string'||!Number.isFinite(Date.parse(x.created_at))||id&&x.id!==id)||method!=='GET'&&rows.length!==1)throw Error('Datenzugriff oder Änderung nicht bestätigt.');
  if(method==='POST'&&(rows[0].status!=='draft'||rows[0].domain!==body.domain||rows[0].goal!==body.goal||rows[0].slot!==body.slot))throw Error('Erstellung nicht bestätigt.');
  if((method==='PATCH'||method==='DELETE')&&rows[0].status!=='cancelled')throw Error('Änderung nicht bestätigt.');
  return rows;
 }
 return {
  list:(token,tenant)=>request(token,tenant,'GET'),
  create(token,tenant,slot,domain,goal){
   if(!Number.isInteger(slot)||slot<1||slot>100||!Object.hasOwn(domains,domain)||!validGoal(goal))throw Error('Fachbereich und Ziel prüfen.');
   return request(token,tenant,'POST',{tenant_id:tenant,slot,domain,goal:goal.trim()});
  },
  cancel:(token,tenant,id)=>request(token,tenant,'PATCH',{status:'cancelled'},id,'draft'),
  remove:(token,tenant,id)=>request(token,tenant,'DELETE',null,id,'cancelled')
 };
}
// V90: only the customer gateway is allowed to start or read a local worker.
export function validWorkerReceipt(e){
 const r=e?.receipt;
 if(!r||!Number.isInteger(r.version)||r.version<0||r.version>3||r.mode!=='local_plan'||r.externalExecution!==false||r.modelInvocation!==false||typeof r.recoveryRequired!=='boolean'||!Array.isArray(r.events)||r.events.length!==r.version+1)return false;
 const patterns={queued:['queued'],claimed:['queued|claimed'],running:['queued|claimed|started'],review_pending:['queued|claimed|started|result_ready'],failed:['queued|claimed|failed:authorization_revoked','queued|claimed|failed:local_error','queued|claimed|started|failed:authorization_revoked','queued|claimed|started|failed:local_error'],cancelled:['queued|approval_expired','queued|cancelled','queued|claimed|cancelled','queued|claimed|lease_expired'],uncertain:['queued|claimed|started|lease_expired']};
 if(!Object.hasOwn(patterns,e.status)||!r.events.every((x,i)=>x&&typeof x.event==='string'&&Number.isSafeInteger(x.at)&&x.at>=0&&(!i||x.at>=r.events[i-1].at))||!patterns[e.status].includes(r.events.map(x=>x.event).join('|'))||r.createdAt!==r.events[0].at||r.updatedAt!==r.events.at(-1).at)return false;
 if(r.recoveryRequired&&!['queued','claimed','running'].includes(e.status))return false;
 return e.status==='review_pending'?typeof e.result==='string'&&/^[a-f0-9]{64}$/.test(r.resultSha256||''):e.result===null&&r.resultSha256===null;
}
export function makeWorkerClient(config,transport=fetch){
 if(config?.localWorker!==true||config?.agentQueue!==true)throw Error('Lokaler Worker nicht freigeschaltet.');
 const base='https://maschine-os-jarvis-api.onrender.com/account/worker/';
 async function call(token,tenant,order,action){
  if(typeof token!=='string'||!token||!uuid.test(tenant||'')||!uuid.test(order||''))throw Error('Ungültiger Auftrag.');
  const payload={tenantId:tenant,orderId:order,...(action==='start'?{approved:true,mode:'local_plan'}:{})};
  const r=await transport(base+action,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error('Worker-Antwort nicht bestätigt. Status abrufen; nicht erneut starten.');
  const v=await r.json(),e=v?.execution;
  if(v?.tenantId!==tenant||v?.orderId!==order||e!==null&&(!e||!uuid.test(e.id||'')||!['queued','claimed','running','review_pending','failed','cancelled','uncertain'].includes(e.status)||e.result!==null&&(e.status!=='review_pending'||typeof e.result!=='string'||e.result.length>8000)))throw Error('Worker-Antwort nicht bestätigt.');
  if(e&&e.receipt!==undefined&&!validWorkerReceipt(e))throw Error('Ausführungsnachweis nicht bestätigt.');
  return e;
 }
 return {status:(t,n,i)=>call(t,n,i,'status'),start:(t,n,i)=>call(t,n,i,'start')};
}
export function attachAgentQueue({getSession,getTenant,getClient,getWorkerClient=()=>null,getNativeClient=()=>null,isModelEnabled,lock}){
 const $=id=>document.getElementById(id),mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.id='aq-panel';panel.hidden=true;
 const controls=mk('fieldset'),lockNotice=mk('p');controls.id='aq-lock-controls';controls.setAttribute('aria-label','Beratungsaufträge und Aktionen');controls.setAttribute('aria-busy','false');lockNotice.id='aq-lock-status';lockNotice.setAttribute('role','status');controls.setAttribute('aria-describedby',lockNotice.id);
 const form=mk('form'),label=mk('label','Fachbereich'),domain=mk('select'),goalLabel=mk('label','Auftragsziel (nur Testdaten)'),goal=mk('textarea'),status=mk('p'),list=mk('ul'),refresh=mk('button','Gespeicherte Aufträge aktualisieren');
 domain.id='aq-domain';label.htmlFor=domain.id;for(const [id,title] of Object.entries(domains)){const option=mk('option',title);option.value=id;domain.append(option)}
 goal.id='aq-goal';goalLabel.htmlFor=goal.id;goal.maxLength=1500;goal.required=true;goal.rows=3;
 const submit=mk('button','Beratungsauftrag dauerhaft speichern');submit.type='submit';refresh.type='button';refresh.className='secondary';
 form.append(label,domain,goalLabel,goal,submit);status.id='aq-status';status.setAttribute('role','status');list.id='aq-list';
 controls.append(form,refresh,status,list);panel.append(mk('h3','Dauerhafte Beratungsaufträge'),mk('p','Mandantenbezogene Entwürfe, maximal 100. Sie bleiben nach Abmeldung erhalten. Speicherung allein startet keine KI oder Geschäftsaktion. Erneutes Öffnen lädt nur das Ziel, nicht frühere Modellantworten.'),lockNotice,controls);
 $('co-panel').before(panel);
 let epoch=0,rows=[];
 function setBusy(value){const disabled=value===true;if(controls.disabled===disabled)return;controls.disabled=disabled;controls.setAttribute('aria-busy',String(disabled));lockNotice.textContent=disabled?'Ein Kontovorgang läuft. Auftragsaktionen sind bis zum Abschluss gesperrt. Es wird nichts vorgemerkt.':'';}
 function clear(){epoch++;rows=[];form.reset();list.replaceChildren();status.textContent='';submit.disabled=refresh.disabled=true;panel.hidden=true}
 async function run(action=null){
  const session=getSession(),tenant=getTenant(),client=getClient(),ticket=++epoch;
  if(!session||!tenant||!client)return clear();
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant&&getClient()===client;
  rows=[];list.replaceChildren();submit.disabled=refresh.disabled=true;status.textContent='Auftragsablage wird geprüft …';
  try{
   if(action)await action(client,session.token,tenant,current);
   if(!current())return;
   const loaded=await client.list(session.token,tenant);
   if(!current())return;
   rows=loaded;
   for(const item of rows){
    const row=mk('li');row.dataset.queueOrder=item.id;
    row.append(mk('strong',item.goal),mk('p',domains[item.domain]+' · '+(item.status==='draft'?'Entwurf':'Abgebrochen')));
    const button=(title,fn)=>{const b=mk('button',title);b.type='button';b.className='secondary';b.onclick=fn;row.append(b);return b};
    if(item.status==='draft'){
     const resume=button('In Beratungsplanung öffnen',()=>{if(!current()||!isModelEnabled()||!window.confirm('Ziel in die lokale Beratungsplanung übernehmen? Bereits eingegebener Zieltext wird ersetzt. Keine KI-Anfrage.'))return;$('co-domain').value=item.domain;$('co-goal').value=item.goal;$('co-goal').focus()});
     resume.disabled=!isModelEnabled();
     button('Entwurf abbrechen',()=>{if(current()&&window.confirm('Diesen gespeicherten Entwurf abbrechen?'))lock(()=>run((c,t,n)=>c.cancel(t,n,item.id)))});
    }else button('Abgebrochenen Entwurf entfernen',()=>{if(current()&&window.confirm('Diesen abgebrochenen Entwurf dauerhaft löschen?'))lock(()=>run((c,t,n)=>c.remove(t,n,item.id)))});
    const worker=getWorkerClient();
    if(worker&&item.status==='draft'){
     const info=mk('p','Worker-Status noch nicht abgefragt. Keine externe Aktion.'),output=mk('pre');output.style.whiteSpace='pre-wrap';output.style.overflowWrap='anywhere';
     let busy=false,checked=false,execution=null,attempted=false;
     const labels={queued:'Wartet',claimed:'Zugewiesen',running:'In Bearbeitung',review_pending:'Entwurf zur fachlichen Prüfung',failed:'Fehlgeschlagen',cancelled:'Abgebrochen',uncertain:'Ergebnis unklar'};
     const sync=()=>{checkButton.disabled=busy;startButton.disabled=busy||!checked||execution!==null||attempted};
     const action=async(kind)=>{
      if(!current()||busy||kind==='start'&&(!checked||execution!==null||attempted))return;
      if(kind==='start'&&!window.confirm('Diesen gespeicherten Testauftrag einmalig für regelbasierte lokale Planung freigeben? Kein KI-Modell und keine externe Aktion.'))return;
      if(kind==='start')attempted=true;
      busy=true;sync();info.textContent='Worker-Status wird geprüft …';output.textContent='';
      try{
       const value=await worker[kind](session.token,tenant,item.id);
       if(!current())return;checked=true;execution=value;
       info.textContent=value?labels[value.status]:'Keine Ausführung vorhanden.';
       const proof=value?.receipt;
       info.textContent+=value?(proof?' · Version '+proof.version+(proof.recoveryRequired?' · Frist abgelaufen; Betreiberprüfung erforderlich. Nicht erneut starten.':''):' · Ältere Antwort ohne Ausführungsnachweis.') : '';
       output.textContent=value?[value.result||'',...(proof?['Ausführungsnachweis (lokale Planung; keine externe Ausführung):',...proof.events.map(e=>new Date(e.at).toISOString()+' · '+e.event),...(proof.resultSha256?['SHA-256: '+proof.resultSha256]:[])]:[])].filter(Boolean).join('\n'):'';
      }catch(e){if(current()){checked=false;info.textContent=e.message}}
      finally{if(current()){busy=false;sync()}}
     };
     const checkButton=button('Worker-Status abrufen',()=>lock(()=>action('status')));
     const startButton=button('Lokalen Worker freigeben',()=>lock(()=>action('start')));
     row.append(info,output);sync();
    }
    const native=getNativeClient();if(native)mountNativeOrder({row,client:native,session,tenant,item,current,lock});
    list.append(row);
   }
   status.textContent=rows.length+' / 100 gespeicherte Aufträge. Änderungen nur nach bestätigter Datenbankantwort.';
  }catch(e){if(current())status.textContent=(e.message||'Auftragsablage nicht verfügbar.')+' Bitte aktualisieren; keine automatische Wiederholung.'}
  finally{if(current()){submit.disabled=rows.length>=100;refresh.disabled=false}}
 }
 form.onsubmit=e=>{e.preventDefault();if(controls.disabled)return;const title=goal.value,area=domain.value;lock(()=>run(async(c,t,n,current)=>{const existing=await c.list(t,n);if(!current())return;await c.create(t,n,nextSlot(existing),area,title);if(current())goal.value=''}))};
 refresh.onclick=()=>{if(!controls.disabled)lock(()=>run())};
 return {clear,setBusy,show(){clear();if(getClient()&&getSession()){panel.hidden=false;return run()}}};
}
