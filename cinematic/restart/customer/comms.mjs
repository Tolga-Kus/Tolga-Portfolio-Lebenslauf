// V73.4: shared company communications register. No email or calendar provider calls.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds=['draft','contact','appointment','request'];
const emailOk=e=>typeof e==='string'&&e.length<=254&&/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);
const dateOk=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function normalizeRecord(input){
 const {kind,title,recipient='',details='',day=''}=input||{};
 if(!kinds.includes(kind)||typeof title!=='string'||!title.trim()||title.trim().length>150||/[\r\n\x00]/.test(title)||typeof details!=='string'||details.length>4000||details.includes('\x00'))throw Error('Ungültiger Eintrag.');
 if((kind==='draft'||recipient!=='')&&!emailOk(recipient))throw Error('Gültige E-Mail-Adresse erforderlich.');
 if(kind==='appointment'?!dateOk(day):day!=='')throw Error('Ungültiges Termindatum.');
 if((kind==='appointment'||kind==='request')&&recipient!=='')throw Error('Empfänger nur für Kontakte und E-Mail-Entwürfe.');
 return {kind,title:title.trim(),recipient:recipient||null,details,day:day||null};
}
export function makeCommsClient(config,transport=fetch){
 if(config?.comms!==true||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url||'')||config.url==='https://auhccyenplvtcxxjicjg.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(config.key||''))throw Error('Kommunikation nicht freigeschaltet.');
 const request=async(token,tenant,body=null)=>{
  if(typeof token!=='string'||!token||!uuid.test(tenant||''))throw Error('Ungültiger Unternehmenszugang.');
  const q=new URLSearchParams({select:'id,tenant_id,kind,title,recipient,details,day,created_at',tenant_id:'eq.'+tenant,limit:'100',order:'created_at.desc,id.desc'});
  const r=await transport(config.url+'/rest/v1/customer_comms_records?'+q,{method:body?'POST':'GET',headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify({tenant_id:tenant,...body})}:{}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Kommunikationseintrag nicht bestätigt.');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length>100||body&&rows.length!==1)throw Error('Ungültige Antwort.');
  for(const row of rows){
   if(row?.tenant_id!==tenant||!uuid.test(row.id||''))throw Error('Ungültiger Unternehmenszugriff.');
   normalizeRecord({...row,recipient:row.recipient??'',day:row.day??''});
  }
  return rows;
 };
 return {list:(t,n)=>request(t,n),create:(t,n,input)=>request(t,n,normalizeRecord(input))};
}
export function attachComms({getSession,getTenant,getClient,lock}){
 const $=id=>document.getElementById(id);
 const labels={draft:'E-Mail-Entwurf (nicht versendet)',contact:'Kontakt',appointment:'Interner Termin',request:'Projektanfrage (intern)'};
 let epoch=0;
 const sync=()=>{const kind=$('cm-kind').value,mail=kind==='draft'||kind==='contact';$('cm-recipient-wrap').hidden=!mail;$('cm-recipient').required=kind==='draft';$('cm-day-wrap').hidden=kind!=='appointment';$('cm-day').required=kind==='appointment';if(!mail)$('cm-recipient').value='';if(kind!=='appointment')$('cm-day').value='';};
 const reset=()=>{$('cm-form').reset();sync()};
 const clear=()=>{epoch++;reset();$('cm-list').replaceChildren();$('cm-status').textContent='';$('cm-panel').hidden=true};
 const run=async(input=null)=>{
  const client=getClient(),session=getSession(),tenant=getTenant(),ticket=++epoch;
  if(!client||!session||!tenant)return clear();
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant;
  $('cm-list').replaceChildren();$('cm-status').textContent='Lade Unternehmenskommunikation …';
  try{
   if(input){await client.create(session.token,tenant,input);if(!current())return;reset()}
   const rows=await client.list(session.token,tenant);
   if(!current())return;
   for(const item of rows){const li=document.createElement('li'),h=document.createElement('strong'),meta=document.createElement('p'),body=document.createElement('pre');h.textContent=item.title;meta.textContent=[labels[item.kind],item.recipient,item.day].filter(Boolean).join(' · ');body.textContent=item.details;li.append(h,meta,body);$('cm-list').append(li)}
   $('cm-status').textContent=rows.length+' Einträge (maximal 100 angezeigt).';
  }catch{if(current())$('cm-status').textContent='Eintrag oder Zugriff nicht bestätigt. Bitte prüfen und aktualisieren.'}
 };
 $('cm-kind').addEventListener('change',sync);
 $('cm-refresh').addEventListener('click',()=>lock(()=>run()));
 $('cm-form').addEventListener('submit',e=>{e.preventDefault();const input={kind:$('cm-kind').value,title:$('cm-title').value,recipient:$('cm-recipient').value.trim(),details:$('cm-details').value,day:$('cm-day').value};lock(()=>run(input))});
 return {clear,show(){clear();if(getClient()&&getSession()){$('cm-panel').hidden=false;return run()}}};
}
