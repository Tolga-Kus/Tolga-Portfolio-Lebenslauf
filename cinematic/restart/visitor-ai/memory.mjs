// Optional encrypted, device-local chat archive. Not server authentication or an account service.
const PREFIX='mos.jarvis.vault.v1.';
const encoder=new TextEncoder(),decoder=new TextDecoder();
const MAX=20,ITER=600000;
const b64=bytes=>btoa(Array.from(new Uint8Array(bytes),b=>String.fromCharCode(b)).join(''));
const unb64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
export function profileName(value){
 const s=String(value||'').trim().normalize('NFC');
 if(s.length<2||s.length>40||!/^[\p{L}\p{N} _.-]+$/u.test(s))throw Error('Profilname: 2–40 Buchstaben, Zahlen oder einfache Trennzeichen.');
 return s;
}
export function normalizeTurns(turns){
 if(!Array.isArray(turns))throw Error('Ungültiger Verlauf.');
 return turns.slice(-40).map(x=>{
  if(!x||!['user','assistant'].includes(x.role)||typeof x.content!=='string')throw Error('Ungültiger Verlauf.');
  return {role:x.role,content:x.content.trim().slice(0,6000)};
 }).filter(x=>x.content);
}
export function contextTurns(turns){const a=normalizeTurns(turns).slice(-4);while(a[0]?.role==='assistant')a.shift();while(a.at(-1)?.role==='user')a.pop();return a.map(x=>({...x,content:x.content.slice(0,1000)}))}
export async function derive(pass,salt){
 if(typeof pass!=='string'||pass.length<12||pass.length>128)throw Error('Passphrase: mindestens 12, maximal 128 Zeichen.');
 const base=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function seal(key,salt,name,records){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const data=encoder.encode(JSON.stringify({version:1,records}));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(PREFIX+name)},key,data);
 return JSON.stringify({version:1,salt:b64(salt),iv:b64(iv),ciphertext:b64(encrypted)});
}
export async function openVault(name,pass,raw){
 try{
  if(typeof raw!=='string'||raw.length>9000000)throw Error();
  const v=JSON.parse(raw);if(v.version!==1)throw Error();
  const salt=unb64(v.salt),iv=unb64(v.iv);if(salt.length!==16||iv.length!==12)throw Error();
  const key=await derive(pass,salt),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:encoder.encode(PREFIX+name)},key,unb64(v.ciphertext));
  const decoded=JSON.parse(decoder.decode(plain));if(decoded.version!==1||!Array.isArray(decoded.records)||decoded.records.length>MAX)throw Error();
  const records=decoded.records.map(r=>{if(typeof r.id!=='string'||!['chat','cloud'].includes(r.mode)||typeof r.title!=='string'||typeof r.updated!=='string')throw Error();return {id:r.id,mode:r.mode,title:r.title.slice(0,80),updated:r.updated,turns:normalizeTurns(r.turns)}});
  return {key,salt,records};
 }catch{throw Error('Profil konnte nicht entsperrt werden. Passphrase oder Daten prüfen.')}
}
export function mountMemory(root,{snapshot,restore,clearChats,storage=window.localStorage}){
 const $=s=>root.querySelector(s),box=$('#memory'),name=$('#mem-name'),pass=$('#mem-pass'),status=$('#mem-status'),list=$('#mem-list'),panel=$('#mem-open'),select=$('#mem-profiles'),save=$('#mem-save'),mode=$('#mem-mode'),title=$('#mem-title');
 let unlocked=null,busy=false,epoch=0;
 const setStatus=s=>status.textContent=s;
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 function profiles(){
  select.replaceChildren(mk('option','Profil auswählen'));select.firstChild.value='';
  try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(!k?.startsWith(PREFIX))continue;const n=k.slice(PREFIX.length);const o=mk('option',n);o.value=n;select.append(o)}}catch{setStatus('Browserspeicher nicht verfügbar.')}
 }
 select.onchange=()=>{name.value=select.value;pass.value=''};
 function controls(){panel.hidden=!unlocked;$('#mem-create').disabled=busy||!!unlocked;$('#mem-unlock').disabled=busy||!!unlocked;$('#mem-lock').disabled=!unlocked||busy;name.disabled=busy||!!unlocked;pass.disabled=busy||!!unlocked;select.disabled=busy||!!unlocked;save.disabled=busy||!unlocked;$('#mem-delete-profile').disabled=busy||!unlocked}
 function lock(){epoch++;unlocked=null;busy=false;pass.value='';title.value='';list.replaceChildren();clearChats();setStatus('Profil gesperrt. Aktive Chats wurden geleert.');controls()}
 async function persist(records){
  const u=unlocked;if(!u)throw Error('Profil gesperrt.');
  const raw=await seal(u.key,u.salt,u.name,records);
  if(unlocked!==u)throw Error('Profil gesperrt.');
  if(storage.getItem(PREFIX+u.name)!==u.raw)throw Error('Profil wurde in einem anderen Tab geändert. Sperren und neu öffnen.');
  storage.setItem(PREFIX+u.name,raw);u.raw=raw;u.records=records;
 }
 function render(){
  list.replaceChildren();if(!unlocked)return;
  $('#mem-label').textContent=unlocked.name+' · '+unlocked.records.length+'/'+MAX+' Chats';
  if(!unlocked.records.length)list.append(mk('p','Noch keine gespeicherten Chats.'));
  for(const r of unlocked.records){
   const item=mk('article');item.className='knowledge-card';
   const open=mk('button','Fortsetzen');open.type='button';
   const del=mk('button','Löschen');del.type='button';
   item.append(mk('strong',r.title),mk('p',(r.mode==='cloud'?'Online-KI':'Lokale KI')+' · '+r.turns.length+' Nachrichten · '+r.updated.slice(0,10)),open,del);
   open.onclick=()=>{if(busy)return;if(!window.confirm('Aktive Chats werden ersetzt. Gespeicherte Nachrichten können bei erneutem Online-Senden an den Anbieter übertragen werden. Fortsetzen?'))return;restore(r.mode,r.turns);setStatus('Chat wiederhergestellt.')};
   del.onclick=async()=>{if(busy||!window.confirm('Diesen gespeicherten Chat löschen?'))return;busy=true;controls();try{await persist(unlocked.records.filter(x=>x.id!==r.id));render();setStatus('Chat gelöscht.')}catch(e){setStatus(e.message)}finally{busy=false;controls()}};
   list.append(item);
  }
 }
 async function start(create){
  if(busy||unlocked)return;let n,p;
  try{n=profileName(name.value);p=pass.value;if(p.length<12||p.length>128)throw Error('Passphrase: 12–128 Zeichen.')}catch(e){setStatus(e.message);return}
  pass.value='';busy=true;controls();const id=++epoch;
  try{
   if(!crypto?.subtle)throw Error('Web Crypto benötigt HTTPS.');
   const k=PREFIX+n,raw=storage.getItem(k);
   if(create){
    if(raw!==null)throw Error('Profil existiert bereits.');
    const salt=crypto.getRandomValues(new Uint8Array(16)),key=await derive(p,salt),records=[];
    const sealed=await seal(key,salt,n,records);if(id!==epoch)return;
    if(storage.getItem(k)!==null)throw Error('Profil existiert bereits.');
    storage.setItem(k,sealed);unlocked={name:n,key,salt,records,raw:sealed};
   }else{
    if(raw===null)throw Error('Profil nicht gefunden.');
    const v=await openVault(n,p,raw);if(id!==epoch)return;
    if(storage.getItem(k)!==raw)throw Error('Profil wurde geändert. Erneut öffnen.');
    unlocked={name:n,...v,raw};
   }
   clearChats();profiles();render();setStatus('Lokales Profil entsperrt. Chats werden nur auf Wunsch gespeichert.');
  }catch(e){if(id===epoch)setStatus(String(e.message).slice(0,180))}
  finally{p='';if(id===epoch){busy=false;controls()}}
 }
 $('#mem-create').onclick=()=>void start(true);$('#mem-unlock').onclick=()=>void start(false);$('#mem-lock').onclick=lock;
 save.onclick=async()=>{
  if(busy||!unlocked)return;const turns=normalizeTurns(snapshot(mode.value));
  if(!turns.length){setStatus('Kein abgeschlossener Chat zum Speichern.');return}
  if(unlocked.records.length>=MAX){setStatus('Archiv voll. Zuerst einen Chat löschen.');return}
  if(!window.confirm('Gespräch inklusive möglicher Dokumentinformationen verschlüsselt auf diesem Gerät speichern?'))return;
  busy=true;controls();
  try{const r={id:crypto.randomUUID(),mode:mode.value,title:(title.value.trim()||turns.find(x=>x.role==='user')?.content||'Chat').slice(0,80),updated:new Date().toISOString(),turns};await persist([r,...unlocked.records]);title.value='';render();setStatus('Chat verschlüsselt gespeichert.')}
  catch(e){setStatus(String(e.message).slice(0,180))}finally{busy=false;controls()}
 };
 $('#mem-delete-profile').onclick=()=>{if(!unlocked||busy||!window.confirm('Profil und alle darin gespeicherten Chats unwiderruflich löschen?'))return;try{storage.removeItem(PREFIX+unlocked.name);lock();profiles();setStatus('Lokales Profil gelöscht.')}catch(e){setStatus(e.message)}};
 window.addEventListener('pagehide',()=>{if(unlocked)lock()});
 window.addEventListener('storage',e=>{if(unlocked&&e.key===PREFIX+unlocked.name){lock();setStatus('Profil in anderem Tab geändert. Erneut entsperren.')}profiles()});
 profiles();controls();box.dataset.ready='true';return {lock};
}
