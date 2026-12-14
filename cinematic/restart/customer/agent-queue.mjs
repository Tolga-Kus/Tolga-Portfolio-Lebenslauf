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
export function attachAgentQueue({getSession,getTenant,getClient,isModelEnabled,lock}){
 const $=id=>document.getElementById(id),mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.id='aq-panel';panel.hidden=true;
 const form=mk('form'),label=mk('label','Fachbereich'),domain=mk('select'),goalLabel=mk('label','Auftragsziel (nur Testdaten)'),goal=mk('textarea'),status=mk('p'),list=mk('ul'),refresh=mk('button','Gespeicherte Aufträge aktualisieren');
 domain.id='aq-domain';label.htmlFor=domain.id;for(const [id,title] of Object.entries(domains)){const option=mk('option',title);option.value=id;domain.append(option)}
 goal.id='aq-goal';goalLabel.htmlFor=goal.id;goal.maxLength=1500;goal.required=true;goal.rows=3;
 const submit=mk('button','Beratungsauftrag dauerhaft speichern');submit.type='submit';refresh.type='button';refresh.className='secondary';
 form.append(label,domain,goalLabel,goal,submit);status.id='aq-status';status.setAttribute('role','status');list.id='aq-list';
 panel.append(mk('h3','Dauerhafte Beratungsaufträge'),mk('p','Mandantenbezogene Entwürfe, maximal 100. Sie bleiben nach Abmeldung erhalten. Speicherung allein startet keine KI oder Geschäftsaktion. Erneutes Öffnen lädt nur das Ziel, nicht frühere Modellantworten.'),form,refresh,status,list);
 $('co-panel').before(panel);
 let epoch=0,rows=[];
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
    list.append(row);
   }
   status.textContent=rows.length+' / 100 gespeicherte Aufträge. Änderungen nur nach bestätigter Datenbankantwort.';
  }catch(e){if(current())status.textContent=(e.message||'Auftragsablage nicht verfügbar.')+' Bitte aktualisieren; keine automatische Wiederholung.'}
  finally{if(current()){submit.disabled=rows.length>=100;refresh.disabled=false}}
 }
 form.onsubmit=e=>{e.preventDefault();const title=goal.value,area=domain.value;lock(()=>run(async(c,t,n,current)=>{const existing=await c.list(t,n);if(!current())return;await c.create(t,n,nextSlot(existing),area,title);if(current())goal.value=''}))};
 refresh.onclick=()=>lock(()=>run());
 return {clear,show(){clear();if(getClient()&&getSession()){panel.hidden=false;return run()}}};
}
