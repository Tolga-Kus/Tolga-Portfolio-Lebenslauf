// V73.2: bounded UTF-8 documents, immutable folder hierarchy, no binary or active HTML.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_BYTES=32768;
const nameOk=n=>typeof n==='string'&&n===n.trim()&&n.length>0&&n.length<=120&&!/[\\/\x00-\x1f\x7f]/.test(n)&&n!=='.'&&n!=='..';
const textOk=t=>typeof t==='string'&&!t.includes('\u0000')&&new TextEncoder().encode(t).length<=MAX_BYTES;
const fields='id,tenant_id,parent_id,kind,name,created_at';
export async function readTextFile(file){
 if(!file||!nameOk(file.name)||! /\.(txt|md|csv)$/i.test(file.name)||file.size>MAX_BYTES)throw Error('Nur TXT, MD oder CSV bis 32 KiB.');
 const body=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
 if(!textOk(body))throw Error('Ungültiger Text.');
 return {name:file.name,body};
}
export function makeFilesClient(config,transport=fetch){
 if(config?.files!==true||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(config.url||'')||config.url==='https://auhccyenplvtcxxjicjg.supabase.co'||!/^sb_publishable_[A-Za-z0-9_-]{10,200}$/.test(config.key||''))throw Error('Dateimanager nicht freigeschaltet.');
 const request=async(token,tenant,parent,{method='GET',id=null,body=null,preview=false}={})=>{
  if(!token||!uuid.test(tenant||'')||parent!==null&&!uuid.test(parent)||id!==null&&!uuid.test(id))throw Error('Ungültige Dateianfrage.');
  const q=new URLSearchParams({select:fields+(preview?',body':''),tenant_id:'eq.'+tenant,parent_id:parent===null?'is.null':'eq.'+parent,limit:'100',order:'kind.desc,name.asc,id.asc'});
  if(id)q.set('id','eq.'+id);
  if(preview)q.set('kind','eq.document');
  const r=await transport(config.url+'/rest/v1/customer_file_nodes?'+q,{method,headers:{apikey:config.key,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Dateizugriff nicht bestätigt.');
  const rows=await r.json();
  if(!Array.isArray(rows)||rows.length>100||rows.some(x=>x?.tenant_id!==tenant||x.parent_id!==parent||!uuid.test(x.id||'')||!['folder','document'].includes(x.kind)||!nameOk(x.name)||id&&x.id!==id||preview&&(x.kind!=='document'||!textOk(x.body)))||(method==='POST'||preview)&&rows.length!==1)throw Error('Dateizugriff nicht bestätigt.');
  return rows;
 };
 const create=(token,tenant,parent,kind,name,body)=>{if(!nameOk(name)||kind==='document'&&(!/\.(txt|md|csv)$/i.test(name)||!textOk(body)))throw Error('Ungültiger Dateiname oder Inhalt.');return request(token,tenant,parent,{method:'POST',body:{tenant_id:tenant,parent_id:parent,kind,name,body}})};
 return {list:(t,n,p)=>request(t,n,p),folder:(t,n,p,name)=>create(t,n,p,'folder',name,null),document:(t,n,p,name,body)=>create(t,n,p,'document',name,body),async preview(t,n,p,id){return (await request(t,n,p,{id,preview:true}))[0]}};
}
export function attachFiles({getSession,getTenant,getClient,lock}){
 const $=id=>document.getElementById(id);
 let epoch=0,path=[];
 const clear=()=>{epoch++;path=[];$('fm-list').replaceChildren();$('fm-preview').textContent='';$('fm-status').textContent='';$('fm-name').value='';$('fm-file').value='';$('fm-path').textContent='';$('fm-panel').hidden=true};
 const run=async(action=null,previewId=null)=>{
  const client=getClient(),session=getSession(),tenant=getTenant(),parent=path.at(-1)?.id??null,ticket=++epoch;
  if(!client||!session||!tenant)return clear();
  const current=()=>epoch===ticket&&getSession()===session&&getTenant()===tenant;
  $('fm-preview').textContent='';$('fm-status').textContent='Lade …';$('fm-list').replaceChildren();
  $('fm-path').textContent=['Dateien',...path.map(x=>x.name)].join(' / ');$('fm-up').disabled=!path.length;
  try{
   if(action)await action(client,session.token,tenant,parent,current);
   if(!current())return;
   const rows=await client.list(session.token,tenant,parent);
   if(!current())return;
   for(const node of rows){
    const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=(node.kind==='folder'?'Ordner: ':'Datei: ')+node.name;
    b.addEventListener('click',()=>lock(async()=>{if(!current())return;if(node.kind==='folder'){path.push(node);await run()}else await run(null,node.id)}));li.append(b);$('fm-list').append(li);
   }
   if(previewId){const doc=await client.preview(session.token,tenant,parent,previewId);if(!current())return;$('fm-preview').textContent=doc.body}
   $('fm-status').textContent=rows.length+' Einträge (max. 100 angezeigt).';
  }catch{if(current())$('fm-status').textContent='Dateizugriff fehlgeschlagen oder Änderung nicht bestätigt.'}
 };
 $('fm-up').addEventListener('click',()=>lock(()=>{path.pop();return run()}));
 $('fm-refresh').addEventListener('click',()=>lock(()=>run()));
 $('fm-folder-form').addEventListener('submit',e=>{e.preventDefault();const name=$('fm-name').value.trim();lock(()=>run(async(c,t,n,p,current)=>{await c.folder(t,n,p,name);if(current())$('fm-name').value=''}))});
 $('fm-upload-form').addEventListener('submit',e=>{e.preventDefault();const file=$('fm-file').files?.[0];lock(()=>run(async(c,t,n,p,current)=>{const data=await readTextFile(file);if(!current())return;await c.document(t,n,p,data.name,data.body);if(current())$('fm-file').value=''}))});
 return {clear,show(){clear();if(getClient()&&getSession()){$('fm-panel').hidden=false;return run()}}};
}
