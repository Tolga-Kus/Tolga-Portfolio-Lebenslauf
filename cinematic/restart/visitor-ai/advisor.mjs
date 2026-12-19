// Explicitly rule-based public advisor; no inference, external actions or personal data persistence.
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
export async function mountAdvisor(root,base){
 const el=root.querySelector('#advisor');if(!el)return;
 try{
  const response=await fetch(new URL('./advisor-data.json',import.meta.url));
  if(!response.ok)throw Error('Katalog nicht erreichbar');
  const data=await response.json();
  const $=s=>el.querySelector(s),mk=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n};
  const form=$('form'),sector=$('[name=sector]'),service=$('[name=service]'),out=$('#advisor-result'),status=$('#advisor-status'),brief=$('#advisor-brief');let report='';
  function option(select,id,title){const o=mk('option',title);o.value=id;select.append(o)}
  data.sectors.forEach(s=>option(sector,s.id,s.title));data.services.forEach(s=>option(service,s.id,s.title));
  function link(label,path){const a=mk('a',label);a.href=new URL(path,base).href;return a}
  function invalidate(){out.hidden=true;report='';brief.value='';status.textContent='Eingaben geändert. Bitte Auswertung neu erstellen.'}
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
    const p=new URL('business/pilot.html',base);p.searchParams.set('branche',s.id);if(services[0])p.searchParams.set('projekt',services[0].id);$('#advisor-pilot').href=p.href;
    report=['MASCHINE OS – Unverbindlicher Projektbrief','Branche: '+s.title,'Ausgangsproblem: '+(v.problem.trim()||'Noch zu klären'),'Gewünschtes Ergebnis: '+(v.goal.trim()||'Noch zu klären'),'Vorgeschlagene Bereiche: '+services.map(x=>x.title).join(', '),'Anwendungsbeispiele: '+s.examples.join('; '),'Messgrößen: '+s.kpi,'Pilotumfang: '+s.pilot,assumptions,text,'Nächster Schritt: Daten, Berechtigungen, Ausgangsmessung, Aufwand und Abnahmekriterien gemeinsam prüfen. Keine Bestellung, keine automatische Übermittlung.'].filter(Boolean).join('\n\n');
    brief.value=report;out.hidden=false;status.textContent='Regelbasierte Beratung erstellt. Kein KI-Modell erforderlich.';out.scrollIntoView({block:'nearest'});
   }catch(err){status.textContent=err.message}
  };
  $('#advisor-copy').onclick=async()=>{if(!report)return;try{await navigator.clipboard.writeText(report);status.textContent='Projektbrief kopiert.'}catch{brief.focus();brief.select();status.textContent='Bitte markierten Text manuell kopieren.'}};
  $('#advisor-download').onclick=()=>{if(!report)return;const url=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));const a=mk('a');a.href=url;a.download='maschine-os-projektbrief.txt';el.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  el.dataset.ready='true';status.textContent='Beratung bereit.';
 }catch{el.querySelector('#advisor-status').textContent='Beratung derzeit nicht verfügbar. Nutzen Sie die Leistungsseiten.'}
}
