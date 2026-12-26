/** A local capacity model, not an actual saving or cash-flow calculation. */
export const ROI_FIELDS = ['volume','before','after','rate','monthly','setup'];

export function calculateRoi(values) {
  if(!values || ROI_FIELDS.some(key=>typeof values[key]!=='number'||!Number.isFinite(values[key])||values[key]<0))return null;
  const {volume,before,after,rate,monthly,setup}=values;
  if(!Number.isSafeInteger(volume))return null;
  const hours=volume*(before-after)/60;
  const netCents=Math.round((hours*rate-monthly)*100);
  if(!Number.isFinite(hours)||!Number.isSafeInteger(netCents))return null;
  const net=netCents===0?0:netCents/100;
  const payback=net>0?setup/net:null;
  if(payback!==null&&!Number.isFinite(payback))return null;
  return {hours,net,payback};
}

const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const precision=(n,digits)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&
  /^\d+(?:\.\d+)?$/.test(String(n))&&(String(n).split('.')[1]?.length??0)<=digits&&
  Number.isSafeInteger(Math.round(n*10**digits));

/** Untrusted, local-only scenario assumptions. Derived totals are never imported. */
export function createRoiBriefing(values){
  if(!exactKeys(values,ROI_FIELDS)||!ROI_FIELDS.every(key=>precision(values[key],key==='volume'?0:['before','after'].includes(key)?1:2))||
      !calculateRoi(values))return null;
  return {protocol:'mos_roi_briefing_v1',authority:'none',effect:'none',input:Object.fromEntries(ROI_FIELDS.map(key=>[key,values[key]]))};
}
export function parseRoiBriefing(text){
  if(typeof text!=='string'||text.length>2048)return null;
  try{
    const packet=JSON.parse(text);
    if(!exactKeys(packet,['protocol','authority','effect','input'])||packet.protocol!=='mos_roi_briefing_v1'||packet.authority!=='none'||packet.effect!=='none')return null;
    return createRoiBriefing(packet.input);
  }catch{return null}
}
const decimal=(n,digits=1)=>n.toLocaleString('de-DE',{maximumFractionDigits:digits});
const euros=n=>n.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
export function formatRoiBriefing(packet){
  const valid=createRoiBriefing(packet?.input);
  if(!valid||packet.protocol!==valid.protocol||packet.authority!=='none'||packet.effect!=='none')return null;
  const {volume,before,after,rate,monthly,setup}=valid.input;
  const result=calculateRoi(valid.input);
  return [
    'Wirtschaftlichkeit – Modellrechnung (keine garantierte Einsparung oder Preisangabe)',
    'Annahmen: '+decimal(volume,0)+' Vorgänge/Monat · '+decimal(before)+' Min. vorher · '+decimal(after)+' Min. im Pilot',
    'Vollkosten je Stunde: '+euros(rate)+' · laufend/Monat: '+euros(monthly)+' · einmaliger Pilot: '+euros(setup),
    'Rechnerische Kapazitätsänderung: '+decimal(result.hours)+' Std./Monat',
    'Kapazitätswert abzüglich laufender Kosten: '+euros(result.net)+'/Monat',
    'Rechnerische Amortisation: '+(result.payback===null?'Kein positiver rechnerischer Rückfluss':decimal(result.payback)+' Monate'),
    'Freie Arbeitszeit ist kein automatisch zahlungswirksamer Gewinn. Nicht enthalten: Steuern, Ausfallrisiko, Wechselaufwand und zusätzliche Integrationskosten.'
  ].join('\n');
}

export function wireRoi(form,root=document) {
  if(!form)return;
  const targets=['hours','net','payback'].map(id=>root.getElementById(id));
  if(targets.some(el=>!el))return;
  const fields=ROI_FIELDS.map(key=>form.querySelector('[name="'+key+'"]'));
  if(fields.some(el=>!el))return;
  const download=root.getElementById('roi-brief-download');
  const exportStatus=root.getElementById('roi-brief-status');
  const readValues=()=>{
    const values={};
    for(let i=0;i<fields.length;i++){
      const field=fields[i];
      const valid=field.value.trim()!==''&&field.validity.valid&&Number.isFinite(field.valueAsNumber)&&field.valueAsNumber>=0;
      if(valid)field.removeAttribute('aria-invalid');else field.setAttribute('aria-invalid','true');
      values[ROI_FIELDS[i]]=valid?field.valueAsNumber:NaN;
    }
    return values;
  };
  const update=()=>{
    const values=readValues();
    const result=calculateRoi(values);
    if(download)download.disabled=!createRoiBriefing(values);
    if(exportStatus)exportStatus.textContent='';
    const [hours,net,payback]=targets;
    if(!result){
      hours.textContent='–';net.textContent='–';
      payback.textContent='Bitte alle Felder mit gültigen, nicht negativen Werten ausfüllen.';
      return;
    }
    hours.textContent=result.hours.toLocaleString('de-DE',{maximumFractionDigits:1,signDisplay:'exceptZero'})+' Std.';
    net.textContent=result.net.toLocaleString('de-DE',{style:'currency',currency:'EUR'});
    payback.textContent=result.payback===null?'Kein positiver rechnerischer Rückfluss':result.payback.toLocaleString('de-DE',{maximumFractionDigits:1})+' Monate';
  };
  form.addEventListener('input',update);form.addEventListener('change',update);update();
  if(download)download.addEventListener('click',()=>{
    const packet=createRoiBriefing(readValues());
    if(!packet){update();return}
    const link=root.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(packet,null,2)],{type:'application/json'}));
    link.href=url;link.download='MASCHINE-OS-Wirtschaftlichkeit.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    if(exportStatus)exportStatus.textContent='Annahmen lokal als Datei heruntergeladen. Nichts wurde gesendet.';
  });
}

/** One local file, preview first, then explicit application to the existing pilot form. */
export function wirePilotRoi(form,root,onChange=()=>{}){
  const [file,review,apply,remove,status,applied]=['pilot-roi-file','pilot-roi-review','pilot-roi-apply','pilot-roi-remove','pilot-roi-status','pilot-roi-applied'].map(id=>root.getElementById(id));
  if(!form||[file,review,apply,remove,status,applied].some(el=>!el))return ()=>null;
  const volume=form.elements.volumen,before=form.elements.minuten;
  if(!volume||!before)return ()=>null;
  let pending=null,accepted=null,revision=0;
  function clearPending(){
    pending=null;review.textContent='';apply.disabled=true;
  }
  function baselineMatches(){
    return accepted!==null&&volume.value!==''&&before.value!==''&&volume.validity.valid&&before.validity.valid&&
      volume.valueAsNumber===accepted.input.volume&&before.valueAsNumber===accepted.input.before;
  }
  function clearAccepted(message){
    if(accepted!==null){accepted=null;applied.textContent='';remove.disabled=true;onChange();}
    if(message)status.textContent=message;
  }
  file.addEventListener('change',async()=>{
    const version=++revision;clearPending();
    const selected=file.files?.[0];file.value='';
    if(!selected){status.textContent='Keine Datei ausgewählt.';return}
    if(selected.size>2048){status.textContent='Ungültige Kalkulationsdatei (maximal 2 KB).';return}
    status.textContent='Datei wird lokal geprüft …';
    let packet=null;
    try{packet=parseRoiBriefing(await selected.text());}catch{}
    if(version!==revision)return;
    if(!packet){status.textContent='Ungültige Kalkulationsdatei. Bisherige Angaben bleiben unverändert.';return}
    pending=packet;review.textContent=formatRoiBriefing(packet);apply.disabled=false;
    status.textContent='Geprüfte Modellrechnung. Erst mit „Kalkulation übernehmen“ werden Menge und heutige Minuten ersetzt.';
  });
  apply.addEventListener('click',()=>{
    if(!pending)return;
    accepted=pending;volume.value=String(accepted.input.volume);before.value=String(accepted.input.before);
    if(!baselineMatches()){clearAccepted('Kalkulation passt nicht zu den Eingabefeldern.');clearPending();return}
    applied.textContent=formatRoiBriefing(accepted);remove.disabled=false;clearPending();
    status.textContent='Kalkulation lokal übernommen. Projektbrief neu erstellen; nichts wurde gesendet.';
    onChange();
  });
  remove.addEventListener('click',()=>clearAccepted('Kalkulation aus dem Projektbrief entfernt; die Eingabefelder bleiben erhalten.'));
  const check=()=>{if(accepted&&!baselineMatches())clearAccepted('Basisdaten geändert. Kalkulation bitte neu übernehmen.');};
  form.addEventListener('input',check);form.addEventListener('change',check);
  form.addEventListener('reset',()=>{revision++;clearPending();clearAccepted('');status.textContent='';});
  const current=()=>baselineMatches()?formatRoiBriefing(accepted):null;
  current.packet=()=>baselineMatches()?createRoiBriefing(accepted.input):null;
  return current;
}
