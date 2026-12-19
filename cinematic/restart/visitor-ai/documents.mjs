// Read-only local document workbench; never uploads files, never executes embedded document code.
export const limits=Object.freeze({bytes:8*1024*1024,pages:20,chars:60000});
const allowed=new Set(['pdf','txt','md','csv','json']);
export function fileKind(file){
 const ext=String(file?.name||'').split('.').pop().toLowerCase();
 if(!allowed.has(ext))throw Error('Bitte PDF, TXT, MD, CSV oder JSON auswählen.');
 if(!Number.isFinite(file.size)||file.size<=0||file.size>limits.bytes)throw Error('Datei muss zwischen 1 Byte und 8 MB groß sein.');
 return ext;
}
const normalize=t=>String(t||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
const stop=new Set('was wie wer wann wo welche welcher welches ist sind der die das den dem und oder von mit fur eine ein einer einen aus zum zur ich mir mich du sie es bitte the what how which about this that'.split(' '));
export function excerpts(pages,query='',max=3){
 const words=[...new Set((normalize(query).match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(w=>!stop.has(w)))].slice(0,30);
 const chunks=[];
 for(const page of pages){
  const text=String(page.text||'');
  for(let i=0;i<text.length;i+=540){const value=text.slice(i,i+660).trim();if(value)chunks.push({page:page.page,text:value,score:words.reduce((n,w)=>n+(normalize(value).includes(w)?1:0),0)})}
 }
 const chosen=words.length?chunks.filter(x=>x.score>0).sort((a,b)=>b.score-a.score):chunks;
 return chosen.slice(0,Math.min(5,Math.max(1,max))).map(({page,text})=>({page,text}));
}
export async function readDocument(file,{signal,onProgress=()=>{},pdfLoader=()=>import('./pdfjs/pdf.mjs')}={}){
 const type=fileKind(file);const check=()=>{if(signal?.aborted)throw Error('Dateiverarbeitung abgebrochen.')};
 check();
 if(type!=='pdf'){
  const raw=await file.text();check();
  if(raw.includes('\0'))throw Error('Keine unterstützte Textdatei.');
  const text=raw.slice(0,limits.chars).trim();if(!text)throw Error('Kein lesbarer Text gefunden.');
  return {pages:[{page:1,text}],totalPages:1,truncated:raw.length>limits.chars,type};
 }
 const pdfjs=await pdfLoader();check();
 pdfjs.GlobalWorkerOptions.workerSrc=new URL('./pdfjs/pdf.worker.mjs',import.meta.url).href;
 const bytes=new Uint8Array(await file.arrayBuffer());check();
 const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,disableFontFace:true,useSystemFonts:false,stopAtErrors:true,cMapUrl:new URL('./pdfjs/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./pdfjs/standard_fonts/',import.meta.url).href});
 const abort=()=>{task.destroy().catch(()=>{})};signal?.addEventListener('abort',abort,{once:true});
 task.onPassword=()=>{abort()};
 try{
  const doc=await task.promise;check();const totalPages=doc.numPages,pages=[];let remaining=limits.chars,truncated=totalPages>limits.pages;
  for(let n=1;n<=Math.min(totalPages,limits.pages);n++){
   check();if(remaining<=0){truncated=true;break}
   const page=await doc.getPage(n);check();
   const content=await page.getTextContent();check();
   const text=content.items.map(x=>typeof x.str==='string'?x.str+(x.hasEOL?'\n':' '):'').join('').trim();
   if(text.length>remaining)truncated=true;
   const kept=text.slice(0,remaining);remaining-=kept.length;pages.push({page:n,text:kept});page.cleanup();
   onProgress(n,Math.min(totalPages,limits.pages));
  }
  if(!pages.some(x=>x.text.trim()))throw Error('Keine Textschicht gefunden. Gescannte PDFs benötigen OCR (noch nicht enthalten).');
  return {pages,totalPages,truncated,type};
 }catch(e){if(signal?.aborted)throw Error('Dateiverarbeitung abgebrochen.');if(/password|destroyed/i.test(String(e?.message)))throw Error('Geschützte PDF oder Verarbeitung nicht möglich. Bitte eine ungeschützte Kopie nutzen.');throw e}
 finally{signal?.removeEventListener('abort',abort);try{await task.destroy()}catch{}}
}
export function mountDocuments(root){
 const $=s=>root.querySelector(s),box=$('#documents'),file=$('#doc-file'),status=$('#doc-status'),question=$('#doc-question'),result=$('#doc-result'),ask=$('#doc-ask'),search=$('#doc-search'),clear=$('#doc-clear'),summary=$('#doc-summary'),stats=$('#doc-stats');
 let data=null,controller=null,revision=0,matches=[];
 const render=()=>{
  result.replaceChildren();
  for(const entry of matches){const card=document.createElement('article');card.className='knowledge-card';const label=document.createElement('strong');label.textContent=data?.type==='pdf'?'Seite '+entry.page:'Textausschnitt';const body=document.createElement('p');body.textContent=entry.text;card.append(label,body);result.append(card)}
  ask.disabled=!matches.length||!data;
 };
 function invalidate(){revision++;controller?.abort();controller=null;data=null;matches=[];file.value='';question.value='';stats.textContent='';search.disabled=true;summary.disabled=true;clear.disabled=true;render();root.dispatchEvent(new CustomEvent('mos-doc-clear'));status.textContent='Keine Datei geladen.'}
 file.onchange=async()=>{
  const selected=file.files?.[0];if(!selected)return;
  revision++;controller?.abort();data=null;matches=[];render();root.dispatchEvent(new CustomEvent('mos-doc-clear'));question.value='';stats.textContent='';search.disabled=true;summary.disabled=true;clear.disabled=false;
  const id=revision;controller=new AbortController();const signal=controller.signal;
  status.textContent='Dokument wird lokal gelesen …';
  const timer=setTimeout(()=>controller?.abort(),30000);
  try{
   const next=await readDocument(selected,{signal,onProgress:(n,t)=>{if(id===revision)status.textContent='PDF wird gelesen · '+n+'/'+t}});
   if(id!==revision)return;data=next;const chars=data.pages.reduce((n,x)=>n+x.text.length,0);
   stats.textContent=selected.name+' · '+data.pages.length+'/'+data.totalPages+' Abschnitte/Seiten · '+chars.toLocaleString('de-DE')+' Zeichen'+(data.truncated?' · Vorschau begrenzt':'');
   status.textContent='Text lokal verfügbar. Fragen oder Stichwörter eingeben.';search.disabled=false;summary.disabled=false;
  }catch(e){if(id===revision)status.textContent=String(e?.message||'Datei konnte nicht gelesen werden.').slice(0,220)}
  finally{clearTimeout(timer);if(id===revision)controller=null}
 };
 question.oninput=()=>{matches=[];render()};
 search.onclick=()=>{if(!data)return;const q=question.value.trim();if(!q){status.textContent='Bitte Frage oder Stichwort eingeben.';return}matches=excerpts(data.pages,q);render();status.textContent=matches.length?'Passende Textstellen gefunden. Keine KI-Antwort.':'Keine passenden Textstellen. Andere Stichwörter oder Dokumentübersicht versuchen.'};
 summary.onclick=()=>{if(!data)return;question.value='Fasse die ausgewählten Dokumentauszüge zusammen.';matches=excerpts(data.pages,'');render();status.textContent='Erste Textausschnitte als Übersicht. Für eine KI-Zusammenfassung lokale KI öffnen.'};
 ask.onclick=()=>{if(!matches.length||!data)return;root.dispatchEvent(new CustomEvent('mos-doc-ask',{detail:{question:question.value.trim().slice(0,800)||'Erkläre die ausgewählten Auszüge.',context:matches.map(x=>'[Abschnitt/Seite '+x.page+'] '+x.text).join('\n\n').slice(0,2100)}}))};
 clear.onclick=invalidate;
 box.dataset.ready='true';invalidate();
 return {clear:invalidate};
}
