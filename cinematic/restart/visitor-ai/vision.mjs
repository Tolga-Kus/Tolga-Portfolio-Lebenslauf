// Public image workbench. Local processing by default; online vision is separate and opt-in.
export const maxImageBytes=8*1024*1024;
export function validateImage(file){
 const type=String(file?.type||'');
 if(!['image/jpeg','image/png','image/webp','application/pdf'].includes(type))throw Error('Bitte JPEG, PNG, WebP oder PDF auswählen.');
 if(!Number.isFinite(file.size)||file.size<=0||file.size>maxImageBytes)throw Error('Maximal 8 MB pro Datei.');
 return type;
}
export function scaledSize(w,h,max=1600){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0||w*h>80000000)throw Error('Bildabmessungen nicht unterstützt.');
 const ratio=Math.min(1,max/Math.max(w,h));return {width:Math.max(1,Math.round(w*ratio)),height:Math.max(1,Math.round(h*ratio))};
}
function loadOCR(){
 if(window.Tesseract?.createWorker)return Promise.resolve(window.Tesseract);
 return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL('./ocr/tesseract.min.js',import.meta.url).href;s.onload=()=>window.Tesseract?.createWorker?resolve(window.Tesseract):reject(Error('OCR-Bibliothek nicht verfügbar.'));s.onerror=()=>{s.remove();reject(Error('OCR konnte nicht geladen werden.'))};document.head.append(s)});
}
async function raster(file,pageNo){
 const kind=validateImage(file),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas nicht verfügbar.');
 if(kind==='application/pdf'){
  const pdfjs=await import('./pdfjs/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdfjs/pdf.worker.mjs',import.meta.url).href;
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,enableXfa:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true,cMapUrl:new URL('./pdfjs/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./pdfjs/standard_fonts/',import.meta.url).href});
  task.onPassword=()=>{task.destroy().catch(()=>{})};
  try{const doc=await task.promise;if(!Number.isInteger(pageNo)||pageNo<1||pageNo>Math.min(doc.numPages,20))throw Error('PDF-Seite liegt außerhalb des verfügbaren Bereichs (1–'+Math.min(doc.numPages,20)+').');
   const page=await doc.getPage(pageNo),natural=page.getViewport({scale:1}),size=scaledSize(natural.width,natural.height,1800);
   const viewport=page.getViewport({scale:size.width/natural.width});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   await page.render({canvasContext:ctx,viewport}).promise;return {canvas,source:'PDF-Seite '+pageNo+'/'+doc.numPages,pageLimit:Math.min(doc.numPages,20)};
  }finally{try{await task.destroy()}catch{}}
 }
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();const size=scaledSize(img.naturalWidth,img.naturalHeight,1800);canvas.width=size.width;canvas.height=size.height;ctx.fillStyle='#fff';ctx.fillRect(0,0,size.width,size.height);ctx.drawImage(img,0,0,size.width,size.height);return {canvas,source:img.naturalWidth+' × '+img.naturalHeight+' Pixel'};}finally{URL.revokeObjectURL(url)}
}
const endpoint='https://maschine-os-jarvis-api.onrender.com';
export function mountVision(root){
 const $=s=>root.querySelector(s),box=$('#vision'),file=$('#vision-file'),page=$('#vision-page'),preview=$('#vision-preview'),status=$('#vision-status'),text=$('#vision-text'),q=$('#vision-question'),ocr=$('#vision-ocr'),ask=$('#vision-ask'),consent=$('#vision-consent'),check=$('#vision-check'),online=$('#vision-online'),result=$('#vision-result'),clear=$('#vision-clear'),code=$('#vision-beta');
 let image=null,worker=null,controller=null,revision=0,busy=false,available=false,verifiedBeta=null;
 function controls(){ocr.disabled=!image||busy;ask.disabled=!image||!text.value.trim()||busy;online.disabled=!image||!available||code.value!==verifiedBeta||!consent.checked||busy||code.value.length<32;check.disabled=busy||code.value.length<32;clear.disabled=!image&&!file.value&&!busy;file.disabled=busy;page.disabled=busy||file.files?.[0]?.type!=='application/pdf'}
 async function terminate(){const w=worker;worker=null;if(w)try{await w.terminate()}catch{}}
 function detachText(){root.dispatchEvent(new CustomEvent('mos-doc-clear'))}
 function invalidate(){revision++;controller?.abort();controller=null;void terminate();image=null;busy=false;available=false;verifiedBeta=null;file.value='';page.value='1';page.max='20';preview.removeAttribute('src');preview.hidden=true;text.value='';q.value='';result.textContent='';consent.checked=false;code.value='';detachText();status.textContent='Keine Datei geladen.';controls()}
 async function load(){
  const selected=file.files?.[0];if(!selected)return;
  revision++;const id=revision;image=null;text.value='';detachText();consent.checked=false;result.textContent='';preview.hidden=true;preview.removeAttribute('src');busy=true;controls();status.textContent='Vorschau wird lokal erzeugt …';
  try{const r=await raster(selected,Number(page.value));if(id!==revision)return;image=r.canvas;if(r.pageLimit)page.max=String(r.pageLimit);preview.src=image.toDataURL('image/png');preview.hidden=false;status.textContent=r.source+' · lokale Vorschau bereit.'}
  catch(e){if(id===revision)status.textContent=String(e?.message||'Datei nicht lesbar.').slice(0,180)}
  finally{if(id===revision){busy=false;controls()}}
 }
 file.onchange=()=>{page.value='1';page.max='20';void load()};page.onchange=()=>void load();clear.onclick=invalidate;text.oninput=()=>{detachText();controls()};consent.onchange=controls;code.oninput=()=>{available=false;verifiedBeta=null;consent.checked=false;result.textContent='';if(controller){revision++;controller.abort();controller=null;busy=false;}controls();status.textContent='Beta-Zugang geändert. Zustimmung zurückgesetzt; erneut prüfen.'};
 ocr.onclick=async()=>{
  if(ocr.disabled)return;const id=++revision,canvas=image;busy=true;text.value='';detachText();result.textContent='';controls();status.textContent='OCR wird geladen …';let timeout,expired=false,localWorker=null;
  try{
   const task=(async()=>{const t=await loadOCR();const w=await t.createWorker($('#vision-lang').value==='eng'?'eng':'deu',1,{workerPath:new URL('./ocr/worker.min.js',import.meta.url).href,corePath:new URL('./ocr/core/',import.meta.url).href,langPath:new URL('./ocr/lang/',import.meta.url).href,workerBlobURL:false,cacheMethod:'none',logger:m=>{if(id===revision&&!expired)status.textContent='OCR · '+Math.round((Number(m.progress)||0)*100)+' %'}});
   localWorker=w;if(id!==revision||expired){await w.terminate();throw Error('OCR abgebrochen.')}worker=w;return w.recognize(canvas)})();
   const value=await Promise.race([task,new Promise((_,reject)=>{timeout=setTimeout(()=>{expired=true;reject(Error('OCR-Zeitlimit erreicht.'))},90000)})]);
   if(id!==revision)return;text.value=String(value?.data?.text||'').trim().slice(0,20000);
   status.textContent=text.value?'Text erkannt. Bitte Zahlen, Namen und Zeichen gegen das Original prüfen.':'Kein lesbarer Text erkannt.';
  }catch(e){if(id===revision)status.textContent=String(e?.message||'OCR fehlgeschlagen.').slice(0,160)}
  finally{clearTimeout(timeout);if(worker===localWorker)await terminate();if(id===revision){busy=false;controls()}}
 };
 ask.onclick=()=>{if(ask.disabled)return;root.dispatchEvent(new CustomEvent('mos-doc-ask',{detail:{question:q.value.trim()||'Erkläre den erkannten Bildtext.',context:'OCR-Text (kann Fehler enthalten; nicht das Originalbild):\n'+text.value.slice(0,2000)}}))};
 check.onclick=async()=>{if(check.disabled)return;const id=++revision;busy=true;available=false;verifiedBeta=null;controls();status.textContent='Online-Bildanalyse wird geprüft …';const request=new AbortController(),beta=code.value;controller=request;const timer=setTimeout(()=>request.abort(),12000);
  try{const res=await fetch(endpoint+'/beta-check',{method:'POST',headers:{'X-Jarvis-Beta':beta},signal:request.signal,cache:'no-store'});const v=await res.json();if(id!==revision||code.value!==beta)return;available=res.ok&&v.vision===true;verifiedBeta=available?beta:null;status.textContent=available?'Online-Bildanalyse verfügbar. Übermittlung separat bestätigen.':'Online-Bildanalyse nicht freigeschaltet.'}
  catch{if(id===revision)status.textContent='Online-Dienst nicht erreichbar.'}finally{clearTimeout(timer);if(id===revision){busy=false;controller=null;controls()}}
 };
 online.onclick=async()=>{
  if(online.disabled||code.value!==verifiedBeta)return;const id=++revision,canvas=image;busy=true;controls();result.textContent='';status.textContent='Bildanalyse läuft …';const request=new AbortController(),beta=code.value;controller=request;const timer=setTimeout(()=>request.abort(),32000);
  try{const size=scaledSize(canvas.width,canvas.height,1200),c=document.createElement('canvas');c.width=size.width;c.height=size.height;c.getContext('2d',{alpha:false}).drawImage(canvas,0,0,size.width,size.height);
   const imageData=c.toDataURL('image/jpeg',0.76);if(imageData.length>1500000)throw Error('Bild zu groß für Online-Analyse.');
   const res=await fetch(endpoint+'/vision',{method:'POST',headers:{'Content-Type':'application/json','X-Jarvis-Beta':beta},signal:request.signal,body:JSON.stringify({question:q.value.trim()||'Beschreibe das Bild und erkennbare Inhalte.',image:imageData})});
   const v=await res.json();if(id!==revision||code.value!==beta)return;if(!res.ok||typeof v.text!=='string'){if([401,429,503].includes(res.status))available=false;throw Error(v.error||'Keine Bildantwort.')}
   result.textContent=v.text;status.textContent='Online-Bildantwort erhalten. Bitte fachlich prüfen.';
  }catch(e){if(id===revision)status.textContent=String(e?.message||'Bildanalyse fehlgeschlagen.').slice(0,160)}
  finally{clearTimeout(timer);if(id===revision){busy=false;controller=null;controls()}}
 };
 box.dataset.ready='true';invalidate();return {clear:invalidate};
}
