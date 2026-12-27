// V133: reuse the existing CRM engine. Local working set, no customer database or sending.
const loadCrm=()=>import('../programs/crm.mjs');
const keys=['id','company','service','stage','netCents','costCents','followUp','note'];
function cents(s){if(typeof s!=='string'||!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))throw Error('Ungültiger Betrag');const [a,b='']=s.split('.');return Number(a)*100+Number(b.padEnd(2,'0'));}
export async function makeDirectCrm(load=loadCrm){
 const crm=await load();let rows=[];
 return {
  list:()=>crm.validateList(rows),
  save(input,oldId=null){
   if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||keys.some(k=>!Object.hasOwn(input,k)||typeof input[k]!=='string'))throw Error('Ungültige Eingaben');
   const record=crm.validateRecord({...input,netCents:cents(input.netCents),costCents:cents(input.costCents)});
   rows=crm.upsert(rows,record,oldId);return record;
  },
  import(text){const next=crm.importBackup(text);rows=next;return rows.length;},
  sample(){rows=crm.validateList(crm.demo());return rows.length;},
  backup:()=>crm.exportBackup(rows),
  report(asOf){return crm.metrics(rows,asOf);},
  offer(id){const r=rows.find(x=>x.id===id);if(!r)throw Error('Vorgang fehlt');return crm.offer(r);},
  stages:crm.STAGES,euro:crm.euro
 };
}
export function mountDirectCrm(parent){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.hidden=true;panel.setAttribute('aria-label','Jarvis CRM und Angebotsproduktion');parent.append(panel);
 let revision=0,controllerPromise=null,model=null;
 const download=(text,type,name)=>{const u=URL.createObjectURL(new Blob([text],{type})),a=mk('a');a.href=u;a.download=name;panel.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 return {async select(id){
  const current=++revision;panel.replaceChildren();panel.hidden=true;if(id!=='crm')return;
  panel.hidden=false;panel.append(mk('h3','Vertrieb direkt in Jarvis bearbeiten'),mk('p','Lokale Vorgänge in diesem Menü. Kein Abgleich mit dem geschützten Kundenkonto. Vor dem Verlassen als JSON sichern; im CRM-Programm wieder importierbar.'));
  const status=mk('p','CRM wird geladen …');status.setAttribute('role','status');panel.append(status);
  try{controllerPromise??=makeDirectCrm();model=await controllerPromise}catch{controllerPromise=null;if(current===revision)status.textContent='CRM nicht verfügbar.';return}
  if(current!==revision)return;
  const form=mk('form'),fields={};let editing=null,version=0;
  for(const [key,label,max] of [['id','Vorgangs-ID',40],['company','Unternehmen',100],['service','Leistung',150],['stage','Vertriebsphase',0],['netCents','Nettopreis (€)',12],['costCents','Interne variable Kosten (€)',12],['followUp','Wiedervorlage',10],['note','Interne Notiz',500]]){
   const l=mk('label',label),i=mk(key==='stage'?'select':key==='note'?'textarea':'input');i.name=key;i.setAttribute('aria-label',label);
   if(key==='stage'){for(const [v,t] of Object.entries(model.stages)){const o=mk('option',t);o.value=v;i.append(o)}}
   else{i.maxLength=max;i.required=!['followUp','note'].includes(key);if(key==='followUp')i.type='date';if(key.endsWith('Cents')){i.type='number';i.min='0';i.step='0.01';i.max='1000000';}}
   fields[key]=i;l.append(i);form.append(l);
  }
  const submit=mk('button','Vorgang hinzufügen');submit.type='submit';form.append(submit);
  const cancel=mk('button','Neue Eingabe');cancel.type='button';form.append(cancel);
  const sample=mk('button','Synthetische Beispiele laden'),backup=mk('button','CRM-Sicherung herunterladen'),importLabel=mk('label','CRM-Sicherung importieren'),file=mk('input');sample.type=backup.type='button';file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','CRM-Sicherung importieren');importLabel.append(file);
  const dateLabel=mk('label','Auswertungsdatum'),date=mk('input');date.type='date';date.value=new Date().toISOString().slice(0,10);date.setAttribute('aria-label','Auswertungsdatum');dateLabel.append(date);
  const summary=mk('p'),list=mk('div');summary.setAttribute('role','status');
  function reset(){editing=null;form.reset();submit.textContent='Vorgang hinzufügen';}
  function render(){const rows=model.list();backup.disabled=!rows.length;list.replaceChildren();try{const m=model.report(date.value);summary.textContent='Vorgänge: '+m.count+' · Offen: '+m.openCount+' · Nettovolumen offen: '+model.euro(m.openNetCents)+' · Fällige Wiedervorlagen: '+m.dueCount+'. Kein Umsatznachweis.'}catch{summary.textContent='Auswertungsdatum prüfen.'}
   for(const r of rows){const a=mk('article'),title=mk('strong',r.company+' · '+r.service),p=mk('p',model.stages[r.stage]+' · '+model.euro(r.netCents)+' · Wiedervorlage: '+(r.followUp||'–')),edit=mk('button','Bearbeiten '+r.id),offer=mk('button','Angebotsentwurf '+r.id);edit.type=offer.type='button';
    edit.onclick=()=>{editing=r.id;for(const [k,v] of Object.entries(r))fields[k].value=k.endsWith('Cents')?(v/100).toFixed(2):v;submit.textContent='Änderung speichern';fields.company.focus()};
    offer.onclick=()=>download(model.offer(r.id),'text/plain;charset=utf-8','jarvis-angebot-'+r.id+'.txt');
    a.append(title,p,edit,offer);list.append(a);
   }
  }
  form.onsubmit=e=>{e.preventDefault();try{model.save(Object.fromEntries(keys.map(k=>[k,fields[k].value])),editing);version++;reset();render();status.textContent='Vorgang lokal übernommen.'}catch{status.textContent='Eingaben oder doppelte Vorgangs-ID prüfen.'}};
  cancel.onclick=reset;date.onchange=render;
  sample.onclick=()=>{if(model.list().length&&!confirm('Lokale Vorgänge durch synthetische Beispiele ersetzen?'))return;model.sample();version++;reset();render();status.textContent='Synthetische Vorgänge geladen.'};
  backup.onclick=()=>download(model.backup(),'application/json','jarvis-crm-sicherung.json');
  file.onchange=async()=>{const f=file.files[0],ticket=version;if(!f)return;try{if(f.size>500000)throw Error();const raw=await f.text();if(current!==revision||ticket!==version)return;if(model.list().length&&!confirm('Lokale Vorgänge durch Sicherung ersetzen?'))return;model.import(raw);version++;reset();render();status.textContent='Sicherung geprüft und übernommen.'}catch{if(current===revision)status.textContent='Sicherung ungültig. Bestehende Vorgänge unverändert.'}finally{file.value=''}};
  panel.append(form,sample,backup,importLabel,dateLabel,summary,list);status.textContent='CRM bereit. Keine Daten werden automatisch übermittelt.';render();
 }};
}
