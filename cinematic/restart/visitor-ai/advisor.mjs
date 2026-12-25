// Explicitly rule-based public advisor; no inference or external actions; explicit, short-lived one-use local handoff.
export function estimate({volume,current,target,rate}){
 const raw=[volume,current,target,rate];
 if(raw.some(x=>x===''||x==null))throw Error('Alle vier Rechenwerte angeben.');
 const [v,c,t,r]=raw.map(Number);
 if(![v,c,t,r].every(x=>Number.isFinite(x)&&x>=0)||!Number.isInteger(v)||v>10000000||c>1440||t>1440||r>10000||t>c)throw Error('Werte prüfen: Zielzeit darf die aktuelle Zeit nicht überschreiten.');
 return {hours:v*(c-t)/60,capacity:v*(c-t)/60*r};
}
export function recommend(data,sectorId,serviceId){
 const sector=data.sectors.find(x=>x.id===sectorId);
 if(!sector)throw Error('Bitte eine Branche wählen.');
 const ids=serviceId?[serviceId,...sector.keys.filter(k=>k!==serviceId)]:sector.keys;
 return {sector,services:ids.slice(0,3).map(id=>data.services.find(s=>s.id===id)).filter(Boolean)};
}
const fmt=new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}),money=new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'});
export const advisorHandoffKey='mos.advisor.pilot.v1';
const advisorNonce=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const advisorSector=new Set(['industrie','handel','dienstleistung','handwerk','agenturen','software']);
const advisorService=new Set(['logistik','office','sales','shop','social','web','dev','automation','production','control']);
const exactKeys=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join('|')===[...keys].sort().join('|');
export function makeAdvisorHandoff(v,id,createdAt){
 if(!advisorNonce.test(id)||!Number.isSafeInteger(createdAt)||createdAt<0)throw Error('Ungültiger Übergabebeleg.');
 if(!advisorSector.has(v.sector)||!advisorService.has(v.service))throw Error('Branche oder Projektbereich nicht gültig.');
 const bounded=x=>{if(typeof x!=='string'||x.length>800)throw Error('Ungültiger Text.');return x.trim()};
 const raw=[v.volume,v.current,v.target,v.rate];
 const assumptions=raw.every(x=>x==='')?null:(estimate(v),{volume:Number(v.volume),current:Number(v.current),target:Number(v.target),rate:Number(v.rate)});
 return {schema:'mos.advisor.pilot.v1',id,createdAt,fields:{branche:v.sector,projekt:v.service,volumen:assumptions?String(assumptions.volume):'',minuten:assumptions?String(assumptions.current):'',problem:bounded(v.problem),ziel:bounded(v.goal)},assumptions};
}
export function takeAdvisorHandoff(storage,id,now=Date.now()){
 try{
  const raw=storage.getItem(advisorHandoffKey);storage.removeItem(advisorHandoffKey);
  if(!advisorNonce.test(id)||typeof raw!=='string'||raw.length>6000)return null;
  const v=JSON.parse(raw);
  if(!exactKeys(v,['schema','id','createdAt','fields','assumptions'])||v.schema!=='mos.advisor.pilot.v1'||v.id!==id||!Number.isSafeInteger(v.createdAt)||!Number.isSafeInteger(now)||now<v.createdAt||now-v.createdAt>120000||!exactKeys(v.fields,['branche','projekt','volumen','minuten','problem','ziel']))return null;
  if(v.assumptions!==null&&(!exactKeys(v.assumptions,['volume','current','target','rate'])||!Object.values(v.assumptions).every(n=>typeof n==='number')))return null;
  const n=v.assumptions??{volume:'',current:'',target:'',rate:''};
  const verified=makeAdvisorHandoff({sector:v.fields.branche,service:v.fields.projekt,problem:v.fields.problem,goal:v.fields.ziel,volume:String(n.volume),current:String(n.current),target:String(n.target),rate:String(n.rate)},id,v.createdAt);
  if(Object.keys(verified.fields).some(k=>verified.fields[k]!==v.fields[k]))return null;
  return verified;
 }catch{return null}
}
export function advisorHandoffNote(v){
 if(!v.assumptions)return '';
 const n=v.assumptions,c=estimate(n);
 return 'Beratungsannahmen (hypothetisch): '+n.volume+' Vorgänge/Monat · '+n.current+' → '+n.target+' Minuten/Vorgang · '+n.rate+' EUR/Stunde. Rechnerischer Zeitwert: '+fmt.format(c.hours)+' Std./Monat · '+money.format(c.capacity)+'/Monat. Keine garantierte Einsparung; Kosten für Implementierung, Betrieb und Qualität nicht berücksichtigt.';
}
export function wireAdvisorHandoff(form,root,params,storage,invalidate){
 const id=params.get('beratung');if(!id)return ()=>null;
 let pending=takeAdvisorHandoff(storage,id),applied=null;
 const f=form.elements,keys=['branche','projekt','volumen','minuten','problem','ziel'];
 if(pending&&(![...f.branche.options].some(o=>o.value===pending.fields.branche)||![...f.projekt.options].some(o=>o.value===pending.fields.projekt)||params.get('branche')!==pending.fields.branche||params.get('projekt')!==pending.fields.projekt))pending=null;
 const panel=root.createElement('fieldset'),legend=root.createElement('legend'),status=root.createElement('p'),review=root.createElement('p'),apply=root.createElement('button'),cancel=root.createElement('button');
 panel.style.minInlineSize='0';legend.textContent='Beratungsvorschlag lokal prüfen';status.setAttribute('role','status');review.style.whiteSpace='pre-wrap';review.style.overflowWrap='anywhere';
 apply.type=cancel.type='button';apply.className='action';cancel.className='action secondary';apply.textContent='Beratungsdaten übernehmen';cancel.textContent='Verwerfen';
 panel.append(legend,status,review,apply,cancel);form.prepend(panel);
 const match=()=>applied&&keys.every(k=>f[k].value===applied.fields[k]);
 const detach=()=>{if(applied&&!match()){applied=null;review.textContent='';cancel.disabled=true;status.textContent='Formular geändert. Frühere Beratungsannahmen nicht mehr übernommen.';invalidate()}};
 const clear=()=>{const had=Boolean(applied);pending=null;applied=null;review.textContent='';apply.disabled=true;cancel.disabled=true;status.textContent=had?'Beratungshinweis entfernt. Formularangaben bleiben unverändert.':'Beratungsdaten verworfen.';invalidate()};
 cancel.onclick=clear;apply.onclick=()=>{if(!pending)return;
  // Respect the original validated decimal precision; pilot initially used .1 steps.
  f.minuten.step='any';
  const next=pending;pending=null;applied=next;for(const k of keys)f[k].value=next.fields[k];
  for(const k of keys)f[k].dispatchEvent(new Event('input',{bubbles:true}));
  apply.disabled=true;cancel.disabled=false;cancel.textContent='Beratungshinweis entfernen';review.textContent=advisorHandoffNote(next);status.textContent='Beratungsdaten übernommen. Bitte vor Erstellung prüfen. Eine separat übernommene Kalkulation hat Vorrang.';invalidate();
 };
 form.addEventListener('input',detach);form.addEventListener('change',detach);form.addEventListener('reset',()=>{applied=null;pending=null;apply.disabled=true;cancel.disabled=true;review.textContent='';status.textContent='Beratungsdaten zurückgesetzt.'});
 if(pending){const v=pending.fields;review.textContent=['Branche und Projekt: '+v.branche+' / '+v.projekt,'Vorgänge/Monat: '+(v.volumen||'Noch zu messen'),'Minuten heute: '+(v.minuten||'Noch zu messen'),'Problem: '+(v.problem||'Noch zu definieren'),'Ziel: '+(v.ziel||'Noch zu definieren'),advisorHandoffNote(pending)].filter(Boolean).join('\n');status.textContent='Nur auf diesem Gerät. Übernahme ersetzt die Formularangaben.'}
 else{apply.disabled=true;cancel.disabled=true;status.textContent='Keine gültige oder aktuelle Beratungsübergabe. Bitte manuell ergänzen.'}
 return ()=>{detach();return match()?advisorHandoffNote(applied):null};
}
export async function mountAdvisor(root,base){
 const el=root.querySelector('#advisor');if(!el)return;
 try{
  const response=await fetch(new URL('./advisor-data.json',import.meta.url));
  if(!response.ok)throw Error('Katalog nicht erreichbar');
  const data=await response.json();
  const $=s=>el.querySelector(s),mk=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
  const form=$('form'),sector=$('[name=sector]'),service=$('[name=service]'),out=$('#advisor-result'),status=$('#advisor-status'),brief=$('#advisor-brief');let report='',pilotTransfer=null;
  function option(select,id,title){const o=mk('option',title);o.value=id;select.append(o)}
  data.sectors.forEach(s=>option(sector,s.id,s.title));data.services.forEach(s=>option(service,s.id,s.title));
  function link(label,path){const a=mk('a',label);a.href=new URL(path,base).href;return a}
  function invalidate(){out.hidden=true;report='';pilotTransfer=null;brief.value='';status.textContent='Eingaben geändert. Bitte Auswertung neu erstellen.'}
  form.addEventListener('input',invalidate);
  form.onsubmit=e=>{
   e.preventDefault();invalidate();
   try{
    const v=Object.fromEntries(new FormData(form)),{sector:s,services}=recommend(data,v.sector,v.service);
    const numbers=[v.volume,v.current,v.target,v.rate];
    const calc=numbers.every(x=>x==='')?null:estimate(v);
    const text=calc?'Mögliche freigesetzte Kapazität: '+fmt.format(calc.hours)+' Std./Monat · '+money.format(calc.capacity)+'/Monat rechnerischer Zeitwert. Keine garantierte Kostensenkung; Implementierung, Betrieb und Qualität sind nicht eingerechnet.':'Keine Wirtschaftlichkeitsrechnung angegeben.';
    const assumptions=calc?'Annahmen: '+v.volume+' Vorgänge/Monat · '+v.current+' → '+v.target+' Minuten/Vorgang · '+v.rate+' EUR/Stunde.':'';
    const cards=$('#advisor-services');cards.replaceChildren();
    for(const item of services){
     const card=mk('article');card.className='advisor-card';card.append(mk('strong',item.title),mk('p',item.description),mk('small','Nachweisstatus im Portfolio: '+item.evidence),link('Leistungsbeispiel öffnen ↗','business/'+item.id+'.html'),link('Fall ausprobieren ↗','functions/fall-'+item.caseId+'.html'));cards.append(card);
    }
    $('#advisor-summary').textContent=s.title+' · '+s.intro;
    $('#advisor-scenario').textContent=s.examples.join(' · ');
    $('#advisor-metrics').textContent='Messgrößen: '+s.kpi+'\nPilotumfang: '+s.pilot;
    $('#advisor-estimate').textContent=[assumptions,text].filter(Boolean).join('\n');
    const p=new URL('business/pilot.html',base);p.searchParams.set('branche',s.id);if(services[0])p.searchParams.set('projekt',services[0].id);$('#advisor-pilot').href=p.href;pilotTransfer={...v,sector:s.id,service:services[0]?.id};
    report=['MASCHINE OS – Unverbindlicher Projektbrief','Branche: '+s.title,'Ausgangsproblem: '+(v.problem.trim()||'Noch zu klären'),'Gewünschtes Ergebnis: '+(v.goal.trim()||'Noch zu klären'),'Vorgeschlagene Bereiche: '+services.map(x=>x.title).join(', '),'Anwendungsbeispiele: '+s.examples.join('; '),'Messgrößen: '+s.kpi,'Pilotumfang: '+s.pilot,assumptions,text,'Nächster Schritt: Daten, Berechtigungen, Ausgangsmessung, Aufwand und Abnahmekriterien gemeinsam prüfen. Keine Bestellung, keine automatische Übermittlung.'].filter(Boolean).join('\n\n');
    brief.value=report;out.hidden=false;status.textContent='Regelbasierte Beratung erstellt. Kein KI-Modell erforderlich. Beim Öffnen des Pilot-Konfigurators können Sie diese Angaben lokal zur Prüfung übernehmen.';out.scrollIntoView({block:'nearest'});
   }catch(err){status.textContent=err.message}
  };
  const pilot=$('#advisor-pilot');pilot.title='Beratungsdaten lokal zur Prüfung an den Pilot-Konfigurator übergeben (keine Übermittlung).';
  pilot.onclick=e=>{if(!report||!pilotTransfer){e.preventDefault();return}if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
   try{const id=crypto.randomUUID(),packet=makeAdvisorHandoff(pilotTransfer,id,Date.now()),next=new URL(pilot.href);if(next.origin!==location.origin)throw Error('Nur interne Übergabe.');
    sessionStorage.setItem(advisorHandoffKey,JSON.stringify(packet));next.searchParams.set('beratung',id);pilot.href=next.href;
   }catch{const next=new URL(pilot.href);next.searchParams.delete('beratung');pilot.href=next.href}
  };
  $('#advisor-copy').onclick=async()=>{if(!report)return;try{await navigator.clipboard.writeText(report);status.textContent='Projektbrief kopiert.'}catch{brief.focus();brief.select();status.textContent='Bitte markierten Text manuell kopieren.'}};
  $('#advisor-download').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));const a=mk('a');a.href=url;a.download='maschine-os-projektbrief.txt';el.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  el.dataset.ready='true';status.textContent='Beratung bereit.';
 }catch{el.querySelector('#advisor-status').textContent='Beratung derzeit nicht verfügbar. Nutzen Sie die Leistungsseiten.'}
}
