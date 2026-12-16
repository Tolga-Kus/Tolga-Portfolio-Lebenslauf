// V132: direct offline website production through the existing website builder.
export const websiteFields=Object.freeze([
 ['brand','Markenname',70],['headline','Überschrift',120],['subheadline','Unterüberschrift',240],
 ['problem','Kundenproblem',600],['solution','Ihre Lösung',600],['offer','Angebot',400],['cta','Handlungsaufforderung',60],
 ['benefit1','Vorteil 1',180],['benefit2','Vorteil 2',180],['benefit3','Vorteil 3',180]
].map(Object.freeze));
const loadBuilder=()=>import('../programs/website-builder.mjs');
const loadScenes=()=>import('../programs/cinematic-scenes.mjs');
export async function createWebsiteDraft(input,load=loadBuilder){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==12||[...websiteFields.map(f=>f[0]),'layout','theme'].some(k=>!Object.hasOwn(input,k)||typeof input[k]!=='string'))throw Error('Webseitenangaben unvollständig.');
 const {benefit1,benefit2,benefit3,...page}=input;
 const b=await load(),validated=b.validatePage({...page,benefits:[benefit1,benefit2,benefit3]});
 return {html:b.generatePage(validated),project:b.exportProject(validated),mode:'local_website_draft',published:false,reviewRequired:true};
}
export function mountDirectWebsite(parent){
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 const panel=mk('section');panel.hidden=true;panel.setAttribute('aria-label','Jarvis Webseitenproduktion');parent.append(panel);
 let revision=0;
 const download=(text,type,name)=>{const url=URL.createObjectURL(new Blob([text],{type})),a=mk('a');a.href=url;a.download=name;panel.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
 return {async select(id){
  const current=++revision;panel.replaceChildren();panel.hidden=true;
  if(id!=='builder')return;
  panel.hidden=false;panel.append(mk('h3','Webseite direkt mit Jarvis erstellen'),mk('p','Eigene Angaben eingeben oder eine ausdrücklich fiktive Vorlage laden. Keine KI-Kosten, keine Veröffentlichung, keine Übermittlung.'));
  const status=mk('p','Vorlagen werden geladen …');status.setAttribute('role','status');panel.append(status);
  let b,scenes;try{[b,scenes]=await Promise.all([loadBuilder(),loadScenes()])}catch{if(current===revision)status.textContent='Builder nicht verfügbar. Bitte direkt öffnen.';return}
  if(current!==revision)return;
  const form=mk('form'),fields={};let result=null,generation=0;
  const sample=mk('select');sample.setAttribute('aria-label','Webseiten-Beispielvorlage');
  for(const [value,title] of [['service','RampenControl (Beispiel)'],...scenes.cinematicPresets.map(p=>[p.id,p.label])]){const o=mk('option',title);o.value=value;sample.append(o)}
  const sampleButton=mk('button','Beispielangaben übernehmen');sampleButton.type='button';
  for(const [key,label,max] of websiteFields){const l=mk('label',label),i=mk(max>180?'textarea':'input');i.name=key;i.maxLength=max;i.required=true;i.setAttribute('aria-label',label);fields[key]=i;l.append(i);form.append(l)}
  for(const [key,label,values] of [['layout','Layout',[['service','Dienstleistung'],['product','Produkt'],['funnel','Funnel'],...scenes.cinematicPresets.map(p=>['cinematic-'+p.id,p.label])]],['theme','Farbstil',[['midnight','Midnight'],['light','Hell'],['forest','Forest']]]]){
   const l=mk('label',label),i=mk('select');i.name=key;i.setAttribute('aria-label',label);for(const [v,t] of values){const o=mk('option',t);o.value=v;i.append(o)}fields[key]=i;l.append(i);form.append(l)
  }
  const submit=mk('button','Webseitenentwurf erstellen'),html=mk('button','HTML herunterladen'),json=mk('button','Projektdatei herunterladen');submit.type='submit';html.type=json.type='button';html.hidden=json.hidden=true;
  const invalidate=()=>{generation++;result=null;html.hidden=json.hidden=true;submit.disabled=false;status.textContent='Angaben prüfen und Entwurf erstellen.'};
  sampleButton.onclick=()=>{const p=sample.value==='service'?b.example():scenes.cinematicExample(sample.value);for(const [k,v] of Object.entries(fields))v.value=k.startsWith('benefit')?p.benefits[Number(k.slice(-1))-1]:p[k];invalidate();status.textContent='Fiktive Beispielangaben geladen. Bitte vor einer echten Verwendung ersetzen.'};
  form.oninput=invalidate;form.onsubmit=async e=>{e.preventDefault();const run=++generation;result=null;html.hidden=json.hidden=true;submit.disabled=true;status.textContent='Entwurf wird erstellt …';try{const draft=await createWebsiteDraft(Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.value])));if(current===revision&&run===generation){result=draft;html.hidden=json.hidden=false;status.textContent='Unveröffentlichter Webseitenentwurf erstellt. HTML oder bearbeitbares Projekt herunterladen. Inhalte und rechtliche Angaben vor Nutzung prüfen.'}}catch{if(current===revision&&run===generation)status.textContent='Ungültige Angaben. Bitte alle Textfelder und Layout prüfen.'}finally{if(current===revision&&run===generation)submit.disabled=false}};
  html.onclick=()=>{if(current===revision&&result)download(result.html,'text/html;charset=utf-8','jarvis-webseitenentwurf.html')};
  json.onclick=()=>{if(current===revision&&result)download(result.project,'application/json','jarvis-webseitenprojekt.json')};
  form.append(submit);panel.insertBefore(sample,status);panel.insertBefore(sampleButton,status);panel.append(form,html,json);invalidate();
 }};
}
