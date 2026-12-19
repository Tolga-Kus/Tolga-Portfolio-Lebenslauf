// Explicitly activated browser speech features. Recognition may use a browser vendor's remote service.
export const languages=Object.freeze({'de-DE':'Deutsch','en-US':'English','tr-TR':'Türkçe'});
export function appendTranscript(current,transcript,max=800){
 const a=String(current||'').trim(),b=String(transcript||'').trim();
 return [a,b].filter(Boolean).join(' ').slice(0,max);
}
export function mountVoice(root,env=window){
 const $=s=>root.querySelector(s),box=$('#voice-tools'),mic=$('#voice-mic'),speak=$('#voice-speak'),stop=$('#voice-stop'),consent=$('#voice-consent'),lang=$('#voice-language'),status=$('#voice-status');
 const Recognition=env.SpeechRecognition||env.webkitSpeechRecognition;
 const synth=env.speechSynthesis,Utterance=env.SpeechSynthesisUtterance;
 const canRecognize=typeof Recognition==='function',canSpeak=!!synth&&typeof Utterance==='function';
 let mode='chat',recognizer=null,timer=null,reading=false,generation=0;
 const answers={chat:'',cloud:''};
 const input=()=>$(mode==='cloud'?'#cloud-question':'#question');
 function controls(){const supported=mode==='chat'||mode==='cloud';box.hidden=!supported;mic.disabled=!supported||!canRecognize||!consent.checked||!!recognizer||reading;speak.disabled=!supported||!canSpeak||!answers[mode]||!!recognizer||reading;stop.disabled=!recognizer&&!reading;lang.disabled=!!recognizer||reading;box.dataset.listening=String(!!recognizer);box.dataset.speaking=String(reading)}
 function cancel(message='Sprachausgabe und Mikrofon beendet.'){
  generation++;clearTimeout(timer);const current=recognizer;recognizer=null;reading=false;
  try{current?.abort()}catch{}try{synth?.cancel()}catch{}
  status.textContent=message;controls();
 }
 mic.onclick=()=>{
  if(mic.disabled)return;let r;const id=++generation,field=input();let heard=false;
  try{r=new Recognition();recognizer=r;r.lang=Object.hasOwn(languages,lang.value)?lang.value:'de-DE';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
   r.onresult=e=>{if(id!==generation)return;for(let i=e.resultIndex||0;i<e.results.length;i++){if(e.results[i].isFinal){const transcript=e.results[i][0]?.transcript;if(!transcript)continue;heard=true;field.value=appendTranscript(field.value,transcript,field.maxLength>0?field.maxLength:800);field.dispatchEvent(new Event('input',{bubbles:true}));}}status.textContent='Erkannter Text steht im Eingabefeld. Bitte prüfen und selbst absenden.'};
   r.onerror=e=>{if(id!==generation)return;cancel(e.error==='not-allowed'||e.error==='service-not-allowed'?'Mikrofon nicht freigegeben. Texteingabe bleibt verfügbar.':'Spracherkennung nicht verfügbar. Bitte tippen oder erneut versuchen.')};
   r.onend=()=>{if(id!==generation)return;clearTimeout(timer);recognizer=null;status.textContent=heard?'Text übernommen. Bitte vor dem Senden prüfen.':'Keine Sprache erkannt. Bitte erneut versuchen.';controls()};
   status.textContent='Mikrofon aktiv · sprechen Sie jetzt.';controls();r.start();timer=setTimeout(()=>cancel('Sprachaufnahme nach 30 Sekunden beendet.'),30000);
  }catch{cancel('Spracherkennung konnte nicht gestartet werden. Bitte Texteingabe verwenden.')}
 };
 speak.onclick=()=>{
  if(speak.disabled)return;const id=++generation;
  try{const u=new Utterance(answers[mode].slice(0,6000));u.lang=Object.hasOwn(languages,lang.value)?lang.value:'de-DE';u.rate=1;
   u.onend=()=>{if(id!==generation)return;reading=false;status.textContent='Antwort vorgelesen.';controls()};
   u.onerror=()=>{if(id!==generation)return;cancel('Vorlesen fehlgeschlagen. Die Antwort bleibt als Text verfügbar.')};
   reading=true;status.textContent='Jarvis liest die letzte Antwort vor.';controls();synth.speak(u);
  }catch{cancel('Sprachausgabe nicht verfügbar.')}
 };
 consent.onchange=()=>{if(!consent.checked&&recognizer)cancel('Mikrofonzustimmung widerrufen.');else controls()};
 stop.onclick=()=>cancel();
 root.addEventListener('mos-answer',e=>{const d=e.detail;if(!d||!Object.hasOwn(answers,d.mode)||typeof d.text!=='string')return;answers[d.mode]=d.text.trim().slice(0,6000);controls()});
 root.addEventListener('mos-chat-reset',e=>{if(Object.hasOwn(answers,e.detail?.mode)){answers[e.detail.mode]='';if(e.detail.mode===mode)cancel('Sprachfunktion zurückgesetzt.');else controls()}});
 env.addEventListener?.('pagehide',()=>cancel());
 status.textContent=canRecognize?(canSpeak?'Sprachfunktionen bereit.':'Mikrofon verfügbar; Vorlesen nicht unterstützt.'):(canSpeak?'Vorlesen verfügbar; Spracherkennung wird nicht unterstützt.':'Sprachfunktionen werden in diesem Browser nicht unterstützt. Texteingabe bleibt verfügbar.');
 controls();
 return {setMode(next){if(mode!==next){cancel();mode=next;controls()}},close(){cancel()},capabilities:{recognition:canRecognize,speech:canSpeak}};
}
