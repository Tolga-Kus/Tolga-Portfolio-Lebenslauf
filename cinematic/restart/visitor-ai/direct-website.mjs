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

// Use the same factory as the standalone editor; do not invent a second renderer.
export async function createJarvisProduction(brief,selectedId,load=()=>import('../programs/website-offer-factory.mjs')){
 const factory=await load();
 const raw=factory.exportProductionPackage(brief,selectedId);
 return {raw,package:JSON.parse(raw)};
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
  const fashion=mk('a','Fashion Studio – eigene Fotokollektion erstellen ↗');
  fashion.href=new URL('../design/fashion-editor.html',import.meta.url).href;panel.append(fashion);
  const media=mk('a','Premium Media Studio – Bildaufträge vorbereiten ↗');
  media.href=new URL('../design/media-studio.html',import.meta.url).href;panel.append(media);

  const master=mk('a','Premium-Master AUREL / Night City erleben ↗');
  master.href=new URL('../design/architecture-night-city.html',import.meta.url).href;
  const edit=mk('a','Architektur-Studio personalisieren ↗');
  edit.href=new URL('../design/architecture-editor.html',import.meta.url).href;
  panel.append(master,edit,mk('p','Interaktive 3D-Designstudie mit personalisierbaren Texten; Geometrie bleibt fiktiv.'));

  const automotive=mk('a','Automotive Studio – Fahrzeugseite erstellen ↗');
  automotive.href=new URL('../design/automotive-editor.html',import.meta.url).href;panel.append(automotive);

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

  // Explicit local production request; separate fields avoid silent assumptions.
  const factory=mk('section');factory.setAttribute('aria-label','Jarvis Website und Angebot');
  factory.append(mk('h3','Website & Offer Factory'),mk('p','Verwendet Markenname, Überschrift als Leistung, Kundenproblem und drei Vorteile aus dem Formular oben. Ergänzen Sie Branche und Zielgruppe. Drei lokale Designkonzepte, kein Versand oder Hosting.'));
  const factoryForm=mk('form'),factoryFields={};
  for(const [key,label,max] of [['audience','Zielgruppe für Angebot',100],['price','Optionaler Preis in EUR',10]]){
   const l=mk('label',label),i=mk('input');i.maxLength=max;i.required=key!=='price';i.setAttribute('aria-label',label);factoryFields[key]=i;l.append(i);factoryForm.append(l);
  }
  for(const [key,label,values] of [['sector','Branche für Angebot',scenes.cinematicPresets.map(p=>[p.id,p.label])],['variant','Bevorzugtes Design',[['cinematic','Cinematic'],['editorial','Editorial'],['funnel','Funnel']]]]){
   const l=mk('label',label),i=mk('select');i.setAttribute('aria-label',label);for(const [v,t] of values){const o=mk('option',t);o.value=v;i.append(o)}factoryFields[key]=i;l.append(i);factoryForm.append(l);
  }
  const go=mk('button','Website-Paket und Angebot erstellen'),save=mk('button','Produktionspaket herunterladen'),offer=mk('button','Angebot herunterladen'),factoryStatus=mk('p'),offerPreview=mk('pre');
  go.type='submit';save.type=offer.type='button';factoryStatus.setAttribute('role','status');offerPreview.style.whiteSpace='pre-wrap';offerPreview.style.overflowWrap='anywhere';
  let packageResult=null,packageRevision=0;
  const clearPackage=()=>{packageRevision++;packageResult=null;save.disabled=offer.disabled=true;go.disabled=false;offerPreview.textContent='';factoryStatus.textContent='Briefing prüfen und Produktionspaket erstellen.'};
  form.addEventListener('input',clearPackage);sampleButton.addEventListener('click',clearPackage);
  factoryForm.addEventListener('input',clearPackage);factoryForm.addEventListener('change',clearPackage);
  factoryForm.onsubmit=async e=>{e.preventDefault();clearPackage();const run=packageRevision;go.disabled=true;factoryStatus.textContent='Entwürfe werden erstellt …';
   try{
    const brief={brand:fields.brand.value,sector:factoryFields.sector.value,audience:factoryFields.audience.value,service:fields.headline.value,problem:fields.problem.value,benefits:[fields.benefit1.value,fields.benefit2.value,fields.benefit3.value],price:factoryFields.price.value};
    const produced=await createJarvisProduction(brief,factoryFields.variant.value);
    if(current!==revision||run!==packageRevision)return;
    packageResult=produced;save.disabled=offer.disabled=false;offerPreview.textContent=produced.package.offer.subject+'\n\n'+produced.package.offer.body;
    factoryStatus.textContent='Drei Designs und Angebotsentwurf erstellt. Freigaben offen; nichts versendet.';
   }catch{if(current===revision&&run===packageRevision)factoryStatus.textContent='Briefing prüfen. Leistung maximal 90 Zeichen; drei bestätigte Vorteile erforderlich.'}
   finally{if(current===revision&&run===packageRevision)go.disabled=false}
  };
  save.onclick=()=>{if(current===revision&&packageResult)download(packageResult.raw,'application/json','jarvis-website-produktionspaket.json')};
  offer.onclick=()=>{if(current===revision&&packageResult){const o=packageResult.package.offer;download(o.subject+'\n\n'+o.body+'\n\n'+o.notice,'text/plain;charset=utf-8','jarvis-website-angebot.txt')}};
  factoryForm.append(go);factory.append(factoryForm,factoryStatus,offerPreview,save,offer);panel.append(factory);clearPackage();

 }};
}
