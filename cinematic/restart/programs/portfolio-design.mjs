// V124: one shared design renderer, public portfolio catalogue and service story integration.
// Build-time only. No customer data, remote calls, scripts or server credentials.
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {cinematicPresets,cinematicExample} from './cinematic-scenes.mjs';
import {generatePage} from './website-builder.mjs';
import {barberEditorial} from './barber-editorial.mjs';
const e=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const services=[
 ['logistik','Logistik','ramp-register.html','Lieferverwaltung öffnen'],
 ['office','Büro & Kommunikation',null,''],
 ['sales','Vertrieb','crm.html','CRM ausprobieren'],
 ['shop','E-Commerce',null,''],
 ['social','Social Media',null,''],
 ['web','Webseiten & Funnel','website-builder.html','Eigene Webseite erstellen'],
 ['dev','Softwareentwicklung',null,''],
 ['automation','Automatisierung','automation-studio.html','Workflow ausprobieren'],
 ['production','Medienproduktion',null,''],
 ['control','Jarvis & Unternehmenssteuerung','controlling.html','Controlling ausprobieren']
];
const css=`:root{color-scheme:dark;font:16px/1.6 system-ui,sans-serif;background:#101112;color:#f1eee8;--gold:#e4ba83;--muted:#bbb8b1}*{box-sizing:border-box}body{margin:0}main{max-width:1320px;margin:auto;padding:clamp(16px,5vw,70px)}nav{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px;padding:12px 0 28px;border-bottom:1px solid #ffffff25}a{color:inherit;text-underline-offset:4px}a:focus-visible,input:focus-visible+label{outline:2px solid var(--gold);outline-offset:4px}.brand{font-weight:750;letter-spacing:.13em;text-decoration:none}.eyebrow{font-size:12px;letter-spacing:.18em;color:var(--gold);text-transform:uppercase}.hero{padding:clamp(45px,9vw,110px) 0}.hero h1{font-family:Georgia,serif;font-size:clamp(44px,9vw,112px);font-weight:400;line-height:.98;letter-spacing:-.05em;max-width:14ch;margin:15px 0 25px;overflow-wrap:anywhere}.hero p:not(.eyebrow),.lead{max-width:65ch;color:var(--muted);font-size:clamp(16px,2vw,20px)}.actions{display:flex;gap:14px;flex-wrap:wrap;margin:25px 0}.cta{display:inline-block;padding:13px 18px;border:1px solid var(--gold);text-decoration:none;font-weight:650}.cta:hover{background:#e4ba8318}.section{border-top:1px solid #ffffff25;padding:35px 0 65px}.section h2{font-family:Georgia,serif;font-weight:400;font-size:clamp(30px,5vw,62px);line-height:1.04;margin:10px 0 25px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:18px}.tile{min-width:0;border:1px solid #ffffff25;padding:20px;background:#1a1b1c;overflow-wrap:anywhere}.tile h3{margin:8px 0;font-size:21px}.tile p{color:var(--muted)}.tile a{display:block;margin:10px 0}.tile .visual{height:150px;overflow:hidden;background:radial-gradient(ellipse at 50% 35%,#354551,#111921);display:grid;place-items:center}.visual svg{width:100%;height:100%;max-height:150px}.visual img{width:100%;height:100%;object-fit:cover;object-position:center 70%}.story{display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:start}.story img{display:block;width:100%;border:1px solid #ffffff25}.story-controls{display:grid;grid-template-columns:auto 1fr auto 1fr;align-items:center;gap:10px}.story-controls label{cursor:pointer}.story-panels{grid-column:1/-1}.story-before,.story-after{padding:24px;background:#1a1b1c;border-left:3px solid var(--gold)}.story-after{display:none}#story-after:checked~.story-panels .story-after{display:block}#story-after:checked~.story-panels .story-before{display:none}.proof{font-size:14px;color:var(--muted)}footer{border-top:1px solid #ffffff25;padding:24px 0;color:var(--muted)}@supports(animation-timeline:view()){ @media(prefers-reduced-motion:no-preference){.tile,.story{animation:arrive linear both;animation-timeline:view();animation-range:entry 0% cover 25%}@keyframes arrive{from{transform:translateY(18px);opacity:.65}to{transform:none;opacity:1}}}}@media(max-width:700px){.story{grid-template-columns:1fr}}@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}`;
const shell=(title,body)=>'<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'self\'; img-src \'self\'; base-uri \'none\'; form-action \'none\'"><title>'+e(title)+' | MASCHINE OS</title><link rel="stylesheet" href="./design.css"></head><body><main><nav><a class="brand" href="../">MASCHINE OS</a><a href="./">Designbibliothek</a><a href="../programs/website-builder.html">Webseiten-Builder</a><a href="../#kontakt">Projekt anfragen</a></nav>'+body+'<footer>Eigene Designstudien und dokumentierte Projektarbeit · keine erfundenen Kundenreferenzen.</footer></main></body></html>';
const title=(label,h,p)=>'<header class="hero"><p class="eyebrow">'+e(label)+'</p><h1>'+e(h)+'</h1><p>'+e(p)+'</p></header>';
export async function buildPortfolioDesign(root,content){
 const out=join(root,'design');await mkdir(out,{recursive:true});
 if(!Array.isArray(content)||content.length!==services.length||new Set(content.map(x=>x.id)).size!==services.length)throw Error('Portfolio service catalogue mismatch');
 await writeFile(join(out,'design.css'),css);
 for(const name of ['spatial-catalog.mjs','spatial-studio.html','spatial-studio.css','spatial-studio.mjs','logistics-experience.html','logistics-experience.css','logistics-experience.mjs'])await writeFile(join(out,name),await readFile(new URL('./'+name,import.meta.url)));
 for(const name of ['fashion-editor.html','fashion-editor.mjs','fashion-collection.mjs','media-studio.html','media-studio.mjs','premium-media-plan.mjs','automotive-editor.html','automotive-editor.mjs','automotive-scene.mjs'])await writeFile(join(out,name),await readFile(new URL('./'+name,import.meta.url)));
 // Original fixed premium master, kept outside script-free customer exports.
 const city=await readFile(new URL('./architecture-night-city.html',import.meta.url),'utf8');
 const cityAnchor='<nav><button id="light"';
 if(city.split(cityAnchor).length!==2)throw Error('City navigation mismatch');
 await writeFile(join(out,'architecture-night-city.html'),city.replace(cityAnchor,'<nav><a href="./" style="align-self:center;font-size:12px">Designbibliothek</a><button id="light"'));
 // Allow only the fixed master script in the opaque preview, not arbitrary scripts.
 const scripts=[...city.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 if(scripts.length!==1)throw Error('Master script mismatch');
 const hash=createHash('sha256').update(scripts[0][1].replace(/\r\n?/g,'\n')).digest('base64');
 const editor=await readFile(new URL('./architecture-editor.html',import.meta.url),'utf8');
 await writeFile(join(out,'architecture-editor.html'),editor.replace("script-src 'self'; style-src 'self';","script-src 'self' 'sha256-"+hash+"'; style-src 'self' 'unsafe-inline';"));
 await writeFile(join(out,'architecture-master-source.txt'),city);
 for(const name of ['architecture-editor.mjs','architecture-personalize.mjs'])await writeFile(join(out,name),await readFile(new URL('./'+name,import.meta.url)));
 await writeFile(join(out,'barber-studio.jpg'),await readFile(new URL('./barber-assets/studio.jpg',import.meta.url)));
 const industryTiles=[];
 for(const p of cinematicPresets){
  const example=cinematicExample(p.id),editorial=p.id==='barber'?await barberEditorial():null,markup=generatePage(example,null,editorial);
  // Same renderer as the editor; back navigation belongs to the public wrapper, not to the exported client template.
  const svg=markup.match(/<svg[\s\S]*?<\/svg>/)?.[0]??'';
  if(!svg&&!editorial)throw Error('Missing illustrative scene '+p.id);
  const name='vorlage-'+p.id+'.html';
  await writeFile(join(out,name),markup.replace('<footer>','<footer><p><a href="./">Zur Designbibliothek</a> · <a href="../programs/website-builder.html">Eigene Vorlage gestalten</a> · <a href="../#kontakt">Projekt anfragen</a></p>'));
  industryTiles.push('<article class="tile"><div class="visual" aria-hidden="true">'+(editorial?'<img src="./barber-studio.jpg" alt="" loading="lazy">':svg)+'</div><p class="eyebrow">Designstudie / '+e(p.label)+'</p><h3>'+e(p.headline)+'</h3><p>'+e(p.subheadline)+'</p><a class="cta" href="./'+name+'">Interaktive Vorlage öffnen</a></article>');
 }
 const serviceTiles=[];
 for(const [id,label,program,action] of services){
  const d=content.find(x=>x.id===id);if(!d)throw Error('Missing service '+id);
  if(!/^[a-z0-9-]+$/.test(d.caseId))throw Error('Invalid case id');
  for(const file of ['business/'+id+'.html','functions/fall-'+d.caseId+'.html','cinematic-assets/solutions/'+id+'.svg',...(program?['programs/'+program]:[])])await access(join(root,file));
  const links='<div class="actions">'+(id==='logistik'?'<a class="cta" href="./logistics-experience.html">Interaktive Rampenwelt erleben</a>':'')+'<a class="cta" href="../business/'+id+'.html">Leistung im Detail</a><a class="cta" href="../functions/fall-'+d.caseId+'.html">Dokumentierter Fall</a>'+ (program?'<a class="cta" href="../programs/'+program+'">'+e(action)+'</a>':'<a class="cta" href="../saas/">Lokale Prozess-Demo</a>')+'<a class="cta" href="../#kontakt">Projekt anfragen</a></div>';
  const story=title('Portfolio / '+label,d.title,d.benefit)+'<section class="section"><p class="eyebrow">Arbeitsablauf im Vergleich</p><h2>Vom Problem zur Lösung.</h2><div class="story"><div><img src="../cinematic-assets/solutions/'+id+'.svg" alt="'+e(d.title)+' – illustrative Prozessgrafik"><p class="proof">Prozessillustration, keine Live-Aufnahme.</p></div><div class="story-controls"><input type="radio" name="story" id="story-before" checked><label for="story-before">Heute</label><input type="radio" name="story" id="story-after"><label for="story-after">Mit MASCHINE OS</label><div class="story-panels"><article class="story-before"><h3>Das Problem</h3><p>'+e(d.problem)+'</p></article><article class="story-after"><h3>Der mögliche Zielprozess</h3><p>'+e(d.solution)+'</p><ul>'+d.rows.map(x=>'<li>'+e(x)+'</li>').join('')+'</ul></article></div></div></div></section><section class="section"><p class="eyebrow">Nutzen &amp; Nachweis</p><h2>Woran wir den Nutzen prüfen.</h2><p class="lead">'+e(d.kpi)+'</p><p class="proof">Nachweisart: '+e(d.proof)+'. Keine garantierte Einsparung. Beispieldaten, keine Live-Ausführung.</p>'+links+'</section>';
  await writeFile(join(out,'leistung-'+id+'.html'),shell(label,story));
  serviceTiles.push('<article class="tile"><p class="eyebrow">Portfolio / '+e(label)+'</p><h3>'+e(d.title)+'</h3><p>'+e(d.benefit)+'</p><a class="cta" href="./leistung-'+id+'.html">Visuellen Ablauf erleben</a></article>');
 }
 const gallery=title('MASCHINE OS / Cinematic Studio','Design trifft Funktion.','Erleben Sie unsere wiederverwendbaren Designstudien und die konkreten Arbeitsabläufe unserer Unternehmenssoftware. Alle Beispiele sind klar als Entwurf oder dokumentierter Fall gekennzeichnet.')+'<div class="actions"><a class="cta" href="#branchen">12 Branchenvorlagen</a><a class="cta" href="#portfolio">10 Leistungswelten</a><a class="cta" href="./spatial-studio.html">Interaktives 3D-Unternehmen</a><a class="cta" href="./fashion-editor.html">Fashion Studio – eigene Fotokollektion</a><a class="cta" href="./media-studio.html">Premium Media Studio</a><a class="cta" href="./architecture-night-city.html">AUREL / Night City – Premium-Master</a><a class="cta" href="./architecture-editor.html">Architektur-Master personalisieren</a><a class="cta" href="./automotive-editor.html">Automotive Studio – Fahrzeugwelten</a><a class="cta" href="./logistics-experience.html">Logistik-Leitstand erleben</a><a class="cta" href="../programs/website-builder.html">Eigene Schablone bearbeiten</a></div><section class="section" id="portfolio"><p class="eyebrow">01 / Unternehmenslösungen</p><h2>Unser Portfolio in Aktion.</h2><div class="grid">'+serviceTiles.join('')+'</div></section><section class="section" id="branchen"><p class="eyebrow">02 / Webseiten-Factory</p><h2>Eine Engine. Zwölf Branchen.</h2><p class="lead">Interaktive illustrative Entwürfe. Noch keine fotorealistischen Premium-Master oder realen Kundenprojekte.</p><div class="grid">'+industryTiles.join('')+'</div></section><section class="section"><p class="eyebrow">03 / Arbeiten statt anschauen</p><h2>Die Plattform ausprobieren.</h2><div class="actions"><a class="cta" href="../programs/">Programme</a><a class="cta" href="../workspace/">3D-Arbeitsplatz</a><a class="cta" href="../saas/">Jarvis Prozess-Demo</a><a class="cta" href="../customer/">Geschützter Unternehmenszugang</a></div></section>';
 await writeFile(join(out,'index.html'),shell('Cinematic Design Factory',gallery));
 // Add visible navigation without replacing the existing homepage, scripts, contact or login.
 const home=join(root,'index.html');let h=await readFile(home,'utf8');
 const anchor='<section class="console solid" id="nachweise">';if(h.split(anchor).length!==2)throw Error('Homepage anchor mismatch');
 const section='<section class="solid mos-design-entry" id="design-factory"><div class="wrap"><div class="sec-head"><span class="eyebrow">Cinematic Design Factory</span><h2 class="h2">Unsere Lösungen. <em>Visuell erlebbar.</em></h2><p class="lead">Zehn Leistungswelten mit Vorher-Nachher-Vergleich und zwölf interaktive Branchenvorlagen. Designstudien, keine echten Kundenreferenzen.</p></div><div class="mos-section-actions"><a class="btn btn-primary" href="./design/">Designwelt öffnen ↗</a><a class="btn btn-ghost" href="./design/spatial-studio.html">3D-Unternehmen erkunden ↗</a><a class="btn btn-ghost" href="./design/architecture-night-city.html">Night City erleben ↗</a><a class="btn btn-ghost" href="./design/architecture-editor.html">Architecture Studio ↗</a><a class="btn btn-ghost" href="./design/fashion-editor.html">Fashion Studio ↗</a><a class="btn btn-ghost" href="./design/automotive-editor.html">Automotive Studio ↗</a><a class="btn btn-ghost" href="./design/media-studio.html">Media Studio ↗</a><a class="btn btn-ghost" href="./design/logistics-experience.html">Logistik-Leitstand erleben ↗</a><a class="btn btn-ghost" href="./programs/website-builder.html">Selbst gestalten ↗</a></div></div></section>';
 h=h.replace(anchor,section+anchor);const menu='<a class="side-contact"';if(!h.includes(menu))throw Error('Sidebar anchor missing');h=h.replace(menu,'<a href="./design/">Cinematic Design Factory ↗</a>'+menu);await writeFile(home,h);
 for(const [id] of services){const f=join(root,'business',id+'.html');const s=await readFile(f,'utf8');if(!s.includes('</body>'))throw Error('Service shell missing');await writeFile(f,s.replace('</body>','<section class="section"><p><a class="action" href="../design/leistung-'+id+'.html">Interaktive Leistungswelt erleben ↗</a></p></section></body>'));}
 for(const name of ['programs/index.html','saas/index.html','workspace/index.html','customer/index.html']){const f=join(root,name);const s=await readFile(f,'utf8');if(!s.includes('</body>'))throw Error('Platform shell missing '+name);await writeFile(f,s.replace('</body>','<footer><p><a href="../design/">Cinematic Design Factory &amp; Portfolio ↗</a></p></footer></body>'));}
 console.log('V124 shared design catalogue: 12 industry exports, 10 portfolio stories, homepage and platform navigation');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const content=JSON.parse(await readFile(new URL('../refine/content.json',import.meta.url),'utf8'));
 await buildPortfolioDesign(resolve(process.argv[2]||'public'),content);
}
