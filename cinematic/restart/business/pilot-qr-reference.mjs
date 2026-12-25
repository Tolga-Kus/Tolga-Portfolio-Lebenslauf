// Local import of the QR Web Studio review receipt into the existing pilot.
// A SHA-256 integrity receipt is not a signature and doesn't authenticate the
// original QR source. No target URL, account, budget or execution is imported.
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const hash=v=>typeof v==='string'&&/^sha256:[a-f0-9]{64}$/.test(v);
const digest=async v=>'sha256:'+Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(v))),b=>b.toString(16).padStart(2,'0')).join('');
const text=(v,max)=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=max&&!/[<>\x00-\x1f\x7f]/.test(v)&&!/(?:[^\s@]+@[^\s@]+\.[^\s@]+|https?:\/\/|www\.|(?:\+?\d[\s().\/-]*){7,})/i.test(v);
const minors=/(?<![\p{L}])(?:kinder\p{L}*|jugendlich\p{L}*|kids?|teenager|teens?|schüler\p{L}*|minderjährig\p{L}*|unter\s+1[4-8])(?![\p{L}])/iu;
const STEPS=[['problem','Ausgangslage'],['solution','Lösung'],['benefits','Nutzen'],['offer','Angebot']];
const NOTICE='Lokaler Prüfbeleg, keine Signatur oder Freigabe. Original-QR-Webseitenübergabe und separat unverändertes Vorschau-Briefing aufbewahren. Keine Zieladresse, kein Serverauftrag, kein Versand.';
const NATIVE_NOTICE='Nur lokale Briefing-Daten. Keine native Verbindung aktiv, keine Freigabe, kein Versand und keine Veröffentlichung.';
const OFFER='Unverbindlicher Pilotentwurf. Preis und Leistungsumfang nach Abstimmung. Keine Kontakt-, Bestell-, Buchungs- oder Trackingfunktion. QR-Zieladresse nicht verbunden oder geprüft.';
export async function readQrPilotReceipt(raw){
 const fail=()=>{throw Error('QR-Prüfbeleg ungültig oder verändert.');};
 if(typeof raw!=='string'||new TextEncoder().encode(raw).length>12000)fail();
 const p=JSON.parse(raw);
 if(!exact(p,['schema','status','review_acknowledged','source_project_sha256','source_transfer_sha256','source_idea_sha256','native_preview_input','native_preview_input_sha256','external_effect','publish_authorized','execution_authorized','notice','integrity_sha256'])||
  p.schema!=='mos-qr-funnel-review-v1'||p.status!=='local_review_draft'||p.review_acknowledged!==true||p.external_effect!==false||p.publish_authorized!==false||p.execution_authorized!==false||p.notice!==NOTICE||
  ![p.source_project_sha256,p.source_transfer_sha256,p.source_idea_sha256,p.native_preview_input_sha256,p.integrity_sha256].every(hash))fail();
 const n=p.native_preview_input;
 if(!exact(n,['schemaVersion','kind','protocol','capabilityId','mode','effect','authority','executionAuthorized','input','notice'])||n.schemaVersion!==1||n.kind!=='mos.customer.funnel.preview_input'||n.protocol!=='customer_funnel_preview_v1'||n.capabilityId!=='funnel.draft.generate'||n.mode!=='draft_only'||n.effect!=='none'||n.authority!=='none'||n.executionAuthorized!==false||n.notice!==NATIVE_NOTICE)fail();
 const v=n.input;
 if(!exact(v,['topic','audience','minorsInvolved','cta','steps'])||!text(v.topic,90)||!text(v.audience,120)||typeof v.minorsInvolved!=='boolean'||(!v.minorsInvolved&&minors.test(v.topic+' '+v.audience))||v.cta!=='Konzept ansehen'||!Array.isArray(v.steps)||v.steps.length!==4)fail();
 for(let i=0;i<STEPS.length;i++){const s=v.steps[i];if(!exact(s,['stage','title','note'])||s.stage!==STEPS[i][0]||s.title!==STEPS[i][1]||!text(s.note,300))fail();}
 // Accept only the known QR-generated plan, never arbitrary reclassified offers.
 if(!/^Ausgangslage noch gemeinsam klären: Welche Informationen und welcher Ablauf werden für .+ tatsächlich benötigt\?$/.test(v.steps[0].note)||
  !/^Vorgesehener Ablauf laut ausgewählter Idee: .+\. Konkrete Zielseite und Kontaktweg sind noch zu prüfen\.$/.test(v.steps[1].note)||
  !/^Ziel: relevante Informationen verständlich bereitstellen; Ziel: vorgesehenen Ablauf nachvollziehbar darstellen; Messgröße separat abstimmen: .+$/.test(v.steps[2].note)||
  v.steps[3].note!==OFFER)fail();
 const {integrity_sha256,...body}=p;
 if(JSON.stringify(p,null,2)!==raw||await digest(JSON.stringify(n))!==p.native_preview_input_sha256||await digest(JSON.stringify(body))!==integrity_sha256)fail();
 return p;
}
export function formatQrPilotReference(p){
 const v=p.native_preview_input.input;
 return ['QR-Konzept – getrennte, lokal geprüfte Entwurfsreferenz','Thema: '+v.topic,'Vorgesehene Zielgruppe: '+v.audience,
  v.minorsInvolved?'Minderjährige einbezogen – zusätzliche Prüfung und Einwilligungen klären.':'Minderjährige laut lokaler Angabe nicht einbezogen.',
  ...v.steps.map(s=>s.title+': '+s.note),
  'Pilotabnahme: tatsächlichen Bedarf bestätigen; Zielgruppe und Mobilansicht prüfen; Zielseite, Kontaktweg und Datenschutz separat abstimmen; Messgröße, Ausgangswert und Zeitraum gemeinsam festlegen.',
  'Keine gemessene Wirkung, keine Preisbindung, kein Auftrag oder Versand. QR-Zieladresse nicht übernommen. Die manuell eingegebenen Pilotdaten und optionalen Modellannahmen sind getrennt zu prüfen.',
  'QR-Projekt: '+p.source_project_sha256,'QR-Übergabe: '+p.source_transfer_sha256,'Katalogidee: '+p.source_idea_sha256,'Briefing: '+p.native_preview_input_sha256,'Lokaler Prüfbeleg: '+p.integrity_sha256,
  'Nur Datei-Integrität, keine Signatur. Original-QR-Webseitenübergabe für unabhängige Quellenprüfung aufbewahren.'].join('\n');
}
export function wireQrPilotReceipt(form,root,onChange=()=>{}){
 const [file,review,apply,remove,status,applied]=['pilot-qr-file','pilot-qr-review','pilot-qr-apply','pilot-qr-remove','pilot-qr-status','pilot-qr-applied'].map(id=>root.getElementById(id));
 if(!form||[file,review,apply,remove,status,applied].some(x=>!x))return ()=>null;
 let pending=null,accepted=null,revision=0,checking=false,baseline=null;
 // A previously focused input can emit a native deferred change when the user
 // clicks Apply. Only an actual change to a manual pilot field revokes the
 // pending review, never a no-op commit of the same captured editor state.
 const manualState=()=>JSON.stringify(['branche','projekt','volumen','minuten','problem','ziel'].map(key=>form.elements.namedItem(key)?.value??null));
 function clearPending(){pending=null;checking=false;baseline=null;review.textContent='';apply.disabled=true;}
 function cancelPending(){if((pending||checking)&&manualState()!==baseline){revision++;clearPending();status.textContent='Eingaben geändert. QR-Datei erneut prüfen.';return true}return false;}
 file.addEventListener('change',async()=>{
  const version=++revision;clearPending();const chosen=file.files?.[0];file.value='';
  if(!chosen){status.textContent='Keine Datei ausgewählt.';return}
  if(chosen.size>12000){status.textContent='QR-Datei zu groß (maximal 12 KB).';return}
  baseline=manualState();checking=true;status.textContent='QR-Prüfbeleg wird lokal geprüft …';let packet=null;
  try{packet=await readQrPilotReceipt(await chosen.text());}catch{}
  if(version!==revision||cancelPending())return;
  checking=false;
  if(!packet){status.textContent='QR-Prüfbeleg ungültig. Bisherige Angaben bleiben unverändert.';return}
  pending=packet;review.textContent=formatQrPilotReference(packet);apply.disabled=false;status.textContent='Datei-Integrität geprüft. Erst ausdrücklich als Entwurfsreferenz übernehmen.';
 });
 apply.addEventListener('click',()=>{if(!pending||cancelPending())return;accepted=pending;applied.textContent=formatQrPilotReference(accepted);remove.disabled=false;clearPending();onChange();status.textContent='QR-Konzept lokal übernommen. Projektbrief neu erstellen; keine Felder automatisch geändert.';});
 function clearAccepted(){if(accepted){accepted=null;applied.textContent='';remove.disabled=true;onChange();}}
 remove.addEventListener('click',()=>{clearAccepted();revision++;clearPending();status.textContent='QR-Konzept entfernt. Manuelle Angaben bleiben erhalten.';});
 for(const type of ['input','change'])form.addEventListener(type,e=>{if(e.target!==file)cancelPending();});
 form.addEventListener('reset',()=>{revision++;clearPending();clearAccepted();status.textContent='';});
 const current=()=>accepted?formatQrPilotReference(accepted):null;
 current.raw=()=>accepted?JSON.stringify(accepted,null,2):null;
 return current;
}
