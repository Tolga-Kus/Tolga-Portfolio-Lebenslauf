import {calculate,saveJourney,dl} from './app.mjs';
const $=s=>document.querySelector(s),mk=(tag,t='')=>{const el=document.createElement(tag);el.textContent=t;return el},cat=JSON.parse($('#catalog').textContent),chains=JSON.parse($('#chain-catalog').textContent);let active=null,step=0,parts=[],pending=null,complete=false,saved=false;
const cards=$('#journey-cards'),form=$('#journey-form'),result=$('#journey-result'),next=$('#journey-next'),stat=$('#journey-status');
const checkpointKey='mos.saas.journey.checkpoint.v1';
const checkpointStatus=mk('p');checkpointStatus.className='small';checkpointStatus.setAttribute('role','status');stat.after(checkpointStatus);
const back=mk('button','Vorherigen Schritt korrigieren');back.type='button';back.className='secondary';back.id='journey-back';back.hidden=true;$('#journey-reset').before(back);
const edit=mk('button','Letzten Schritt korrigieren');edit.type='button';edit.className='secondary';edit.id='journey-edit';$('#journey-export').after(edit);
function formValues(){return Object.fromEntries(new FormData(form))}
function persist(){
 try{
  if(!active){localStorage.removeItem(checkpointKey);checkpointStatus.textContent='Kein laufender Prozess gespeichert.';return}
  localStorage.setItem(checkpointKey,JSON.stringify({version:1,chain:active.id,parts:parts.map(p=>({values:p.values})),draft:complete?null:formValues(),saved:complete&&saved}));
  checkpointStatus.textContent='Arbeitsstand in diesem Browser gespeichert · nur Beispieldaten.';
 }catch{checkpointStatus.textContent='Arbeitsstand konnte nicht gespeichert werden. Browser nicht schließen oder Ergebnis exportieren.'}
}
function validValues(module,raw,strict){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Ungültiger Arbeitsstand');
 const values={};
 for(const [id,,type] of module.fields){
  const v=raw[id];if(typeof v!=='string'||v.length>180)throw Error('Ungültiges Feld');
  if(strict&&(!v.trim()||(type==='number'&&(!Number.isFinite(Number(v))||Number(v)<0||Number(v)>1e9))))throw Error('Ungültige Eingabe');
  values[id]=v;
 }
 return values;
}
function restore(){
 try{
  const raw=localStorage.getItem(checkpointKey);if(!raw)return;
  const c=JSON.parse(raw),chain=chains.find(x=>x.id===c.chain);
  if(c.version!==1||!chain||!Array.isArray(c.parts)||c.parts.length>chain.modules.length)throw Error('Ungültiger Arbeitsstand');
  const rebuilt=c.parts.map((p,i)=>{const m=cat.find(x=>x.id===chain.modules[i]),values=validValues(m,p.values,true);return {title:m.title,values,text:calculate(m.id,values)}});
  const done=rebuilt.length===chain.modules.length;
  const draft=done?null:validValues(cat.find(x=>x.id===chain.modules[rebuilt.length]),c.draft,false);
  begin(chain);parts=rebuilt;step=parts.length;saved=done&&c.saved===true;
  if(done){finish();$('#journey-save').disabled=saved}else{drawStep(draft);stat.textContent='Arbeitsstand wiederhergestellt. Bitte Eingaben prüfen und erneut auswerten.';persist()}
 }catch{try{localStorage.removeItem(checkpointKey)}catch{}checkpointStatus.textContent='Der vorherige Arbeitsstand war nicht verfügbar oder ungültig.'}
}
function rewind(){
 if(!active||!parts.length)return;
 if(!window.confirm('Letzten übernommenen Schritt erneut bearbeiten? Nachfolgende Ergebnisse werden verworfen. Bereits gespeicherte Arbeitsmappen bleiben unverändert.'))return;
 const prev=parts.pop();step=parts.length;complete=false;saved=false;delete document.documentElement.dataset.journeyComplete;
 $('.journey-work').hidden=false;$('#journey-complete').hidden=true;$('#journey-save').disabled=false;drawStep(prev.values);persist();
}
back.onclick=rewind;edit.onclick=rewind;
function renderCards(list){cards.replaceChildren();for(const chain of list){const b=mk('button');b.type='button';b.className='journey-card';b.dataset.chain=chain.id;b.setAttribute('aria-pressed',String(active?.id===chain.id));b.append(mk('b',chain.name),mk('span',chain.description),mk('em',chain.modules.length+' Schritte · Ablauf öffnen ↗'));b.onclick=()=>begin(chain);cards.append(b)}}
$('#goal-form').onsubmit=e=>{e.preventDefault();const q=$('#goal').value.toLocaleLowerCase('de-DE').trim();const ranked=chains.map(c=>({c,score:c.keywords.filter(k=>q.includes(k)).length})).filter(x=>x.score).sort((a,b)=>b.score-a.score);renderCards(ranked.length?ranked.map(x=>x.c):chains);$('#goal-status').textContent=ranked.length?ranked.length+' passende Beispielprozesse anhand Ihrer Stichwörter. Wählen Sie einen Ablauf.':'Keine eindeutige Stichwortzuordnung. Wählen Sie einen der fünf Beispielprozesse.'};
function begin(c){if(active&&!complete&&parts.length&&!window.confirm('Bisherige nicht gespeicherte Teilergebnisse verwerfen?'))return;active=c;step=0;parts=[];pending=null;complete=false;saved=false;delete document.documentElement.dataset.journeyComplete;$('#journey-run').hidden=false;$('#journey-complete').hidden=true;$('.journey-work').hidden=false;$('#journey-name').textContent=c.name;$('#journey-save').disabled=false;renderCards(chains);drawStep();persist()}
function handoff(module){
 const prior=parts.at(-1),first=parts[0],fields={};if(!prior)return {fields,note:''};
 const v=prior.values||{},a=first.values||{};
 if(active.id==='logistics'&&module==='workflow'){const diff=Number(a.delivered)-Number(a.ordered);fields.source='Wareneingang / Lieferbeleg';fields.trigger=diff===0?'Liefermenge bestätigt':'Mengendifferenz festgestellt';fields.rule=a.article+': bestellt '+a.ordered+', geliefert '+a.delivered+'; Differenz '+diff;fields.target=diff===0?'Buchungsprüfung':'Klärfallverwaltung'}
 if(active.id==='logistics'&&module==='control'){fields.task='Wareneingang '+a.article+' – '+v.target;fields.acceptance=v.rule+'; Ergebnis dokumentiert'}
 if(active.id==='customer'&&module==='sales'){fields.service='Angebot zu '+a.subject+' (Umfang prüfen)'}
 if(active.id==='customer'&&module==='control'){fields.task='Angebot '+v.service+' prüfen';fields.acceptance='Kalkulation '+(Number(v.hours)*Number(v.rate)).toFixed(2)+' EUR netto; Leistungsumfang und Konditionen geprüft'}
 if(active.id==='commerce'&&module==='marketing'){fields.goal='Deckungsbeitrag je Einheit '+(Number(a.price)-Number(a.cost)-Number(a.fees)).toFixed(2)+' EUR; Angebot und Wirtschaftlichkeit prüfen'}
 if(active.id==='commerce'&&module==='web'){fields.offer=v.product;fields.benefit='Angebot für '+v.audience+' – konkreten Kundennutzen ergänzen'}
 if(active.id==='engineering'&&module==='control'){fields.task='Review: '+v.scope;fields.acceptance=v.test}
 if(active.id==='creative'&&module==='media'){fields.topic=v.product;fields.audience=v.audience}
 if(active.id==='creative'&&module==='web'){fields.offer=a.product;fields.benefit='Angebot für '+a.audience+' – konkreten Kundennutzen ergänzen'}
 for(const k of Object.keys(fields))fields[k]=String(fields[k]).slice(0,180);
 return {fields,note:prior.title+'\\n'+prior.text};
}
function drawStep(draft=null){back.hidden=step===0;const m=cat.find(x=>x.id===active.modules[step]);$('#journey-steps').replaceChildren(...active.modules.map((id,i)=>{const li=mk('li',(i<step?'✓ ':String(i+1).padStart(2,'0')+' · ')+cat.find(x=>x.id===id).title);if(i<step)li.className='done';if(i===step)li.setAttribute('aria-current','step');return li}));const transfer=handoff(m.id);$('#handoff').hidden=!transfer.note;$('#handoff-text').textContent=transfer.note;form.replaceChildren(mk('h3',m.title));for(const [id,label,type,def] of m.fields){const l=mk('label',label),i=mk('input');i.name=id;i.type=type;i.value=def;i.required=true;if(type==='number'){i.min='0';i.max='1000000000';i.step='any'}else i.maxLength=180;
if(m.id==='control'&&id==='task')i.value=active.name+' – Ergebnis prüfen';if(Object.hasOwn(transfer.fields,id)){i.value=transfer.fields[id];l.append(mk('span','Aus vorherigem Schritt übernommen – bitte prüfen'))}if(draft&&Object.hasOwn(draft,id))i.value=draft[id];l.append(i);form.append(l)}const b=mk('button','Schritt auswerten');b.type='submit';form.append(b);pending=null;next.disabled=true;result.textContent='Eingaben prüfen und auswerten.';stat.textContent='Schritt '+(step+1)+' von '+active.modules.length+'. Übernommene Daten und zusätzliche Beispielwerte vor Freigabe prüfen.';document.documentElement.dataset.journeyStep=String(step+1)}
form.onsubmit=e=>{e.preventDefault();const m=cat.find(x=>x.id===active.modules[step]);try{const values=Object.fromEntries(new FormData(form));pending={title:m.title,values,text:calculate(m.id,values)};result.textContent=pending.text;next.disabled=false;stat.textContent='Auswertung bereit. Prüfen und als Entwurf übernehmen.'}catch(e){pending=null;next.disabled=true;stat.textContent=e.message}};
form.addEventListener('input',()=>{pending=null;next.disabled=true;result.textContent='Eingaben geändert. Bitte erneut auswerten.';persist()});
next.onclick=()=>{if(!pending||complete)return;parts.push(pending);step++;if(step<active.modules.length){drawStep();persist();return}finish()};
function finish(){complete=true;back.hidden=true;$('.journey-work').hidden=true;$('#handoff').hidden=true;$('#journey-steps').querySelectorAll('li').forEach(li=>{li.className='done';li.removeAttribute('aria-current')});$('#journey-report').textContent=active.name+'\nLOKALER PROZESSENTWURF / BEISPIELDATEN\n\n'+parts.map((p,i)=>(i+1)+'. '+p.title+'\n'+p.text).join('\n\n')+'\n\nAbnahme: Eingaben, Übergaben, Berechtigungen und tatsächliche Zielsysteme vor Umsetzung prüfen.';$('#journey-complete').hidden=false;stat.textContent='Alle Schritte übernommen. Keine externe Ausführung.';document.documentElement.dataset.journeyComplete=active.id;$('#journey-save').disabled=saved;persist()}
$('#journey-reset').onclick=()=>{if(parts.length&&!complete&&!window.confirm('Nicht gespeicherte Teilergebnisse verwerfen?'))return;active=null;parts=[];pending=null;step=0;complete=false;saved=false;$('#journey-run').hidden=true;delete document.documentElement.dataset.journeyComplete;renderCards(chains);persist()};
$('#journey-save').onclick=()=>{if(!complete||saved)return;if(saveJourney(active.name,$('#journey-report').textContent)){saved=true;$('#journey-save').disabled=true;stat.textContent='Arbeitsmappe lokal gespeichert.';persist()}else stat.textContent='Speicherung fehlgeschlagen oder Auftragslimit erreicht. Bitte herunterladen.'};
$('#journey-export').onclick=()=>{if(complete)dl('maschine-prozessentwurf.txt',$('#journey-report').textContent,'text/plain;charset=utf-8')};renderCards(chains);restore();document.documentElement.dataset.journeyReady='true';