// V73: restricted workspace data client. The database must enforce tenant RLS independently.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds=['project','task','folder'],states=['open','doing','done'];
export function makeWorkspaceClient(config,transport=fetch){
 if(config?.workspace!==true||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url||'')||config.url==='https://auhccyenplvtcxxjicjg.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(config.key||''))throw Error('Arbeitsbereich noch nicht freigeschaltet.');
 const request=async(token,tenant,method,fields={},id=null)=>{
  if(typeof token!=='string'||!token||!uuid.test(tenant)||id!==null&&!uuid.test(id))throw Error('Ungültiger Arbeitsbereich.');
  const q=new URLSearchParams({select:'id,tenant_id,kind,title,status,created_at',tenant_id:'eq.'+tenant});
  if(id)q.set('id','eq.'+id);
  if(method==='GET'){q.set('order','created_at.desc,id.desc');q.set('limit','100')}
  const r=await transport(config.url+'/rest/v1/customer_workspace_items?'+q,{method,headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},...(method==='GET'?{}:{body:JSON.stringify(fields)}),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Arbeitsbereich derzeit nicht verfügbar oder keine Berechtigung.');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length>100||rows.some(x=>x?.tenant_id!==tenant||!uuid.test(x.id||'')||!kinds.includes(x.kind)||!states.includes(x.status)||typeof x.title!=='string')||method!=='GET'&&(rows.length!==1||id&&rows[0].id!==id))throw Error('Änderung oder Datenzugriff nicht bestätigt.');
  return rows;
 };
 return {
  list:(token,tenant)=>request(token,tenant,'GET'),
  create(token,tenant,kind,title){if(!kinds.includes(kind)||typeof title!=='string'||!title.trim()||title.trim().length>150)throw Error('Name oder Typ ungültig.');return request(token,tenant,'POST',{tenant_id:tenant,kind,title:title.trim(),status:'open'})},
  setStatus(token,tenant,id,status){if(!states.includes(status))throw Error('Status ungültig.');return request(token,tenant,'PATCH',{status},id)}
 };
}
export function attachWorkspace({getSession,getTenant,getClient,lock}){
 const $=id=>document.getElementById(id);
 let epoch=0;
 const clear=()=>{epoch++;$('ws-list').replaceChildren();$('ws-title').value='';$('ws-status').textContent='';$('ws-panel').hidden=true};
 const run=async(action)=>{
  const client=getClient(),session=getSession(),tenant=getTenant(),ticket=++epoch;
  if(!client||!session||!tenant)return clear();
  $('ws-list').replaceChildren();$('ws-status').textContent='Arbeitsbereich wird geladen …';
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant;
  try{
   if(action)await action(client,session.token,tenant,current);
   if(!current())return;
   const rows=await client.list(session.token,tenant);
   if(!current())return;
   for(const item of rows){
    const row=document.createElement('li'),title=document.createElement('strong'),meta=document.createElement('span'),select=document.createElement('select');
    title.textContent=item.title;meta.textContent=({project:'Projekt',task:'Aufgabe',folder:'Ordner-Eintrag'})[item.kind];select.setAttribute('aria-label','Status: '+item.title);
    for(const [value,label] of [['open','Offen'],['doing','In Arbeit'],['done','Erledigt']]){const opt=document.createElement('option');opt.value=value;opt.textContent=label;select.append(opt)}select.value=item.status;
    select.addEventListener('change',()=>lock(()=>run((c,t,n)=>c.setStatus(t,n,item.id,select.value))));
    row.append(title,meta,select);$('ws-list').append(row);
   }
   $('ws-status').textContent=rows.length?rows.length+' Einträge (maximal 100 angezeigt).':'Noch keine Einträge.';
  }catch{if(current())$('ws-status').textContent='Arbeitsbereich nicht verfügbar. Änderungen sind nicht bestätigt; bitte neu laden.'}
 };
 $('ws-form').addEventListener('submit',e=>{e.preventDefault();const title=$('ws-title').value,kind=$('ws-kind').value;lock(()=>run(async(c,t,n,current)=>{await c.create(t,n,kind,title);if(current())$('ws-title').value=''}))});
 $('ws-refresh').addEventListener('click',()=>lock(()=>run()));
 return {clear,show(){clear();if(getClient()&&getSession()){$('ws-panel').hidden=false;return run()}}};
}
