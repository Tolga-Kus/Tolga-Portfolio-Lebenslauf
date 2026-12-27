// Local-only bounded proof. Intentionally NOT installed in the browser, private
// renderer, Core job registry, gateway or API. No caller-supplied path or identity.
// The exact one-template proof uses the full pinned TwoBuckets native design with an
// independent, fictional information portal sample. No real company or approval claim.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {renderNativeProspect,describeNativeProspectCoverage,validateNativeProspectCoverage} from './native-prospect.mjs';
import {sectionMarkup,textNodes,decode,esc,parseTemplate} from './template.mjs';
import {slots} from './full-native-two-buckets-copy.mjs';
const manifest=JSON.parse(readFileSync(new URL('./full-native-two-buckets-manifest.json',import.meta.url),'utf8'));
const id='two-buckets',name='Muster Fahrzeugpflege Nord';
const hash=(algorithm,b)=>createHash(algorithm).update(b).digest('hex');
const gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const fail=message=>{throw Error('FULL_NATIVE_PROOF: '+message)};
function pinned(entry,base){
 if(!entry||!/^([a-z0-9._-]+\/)*[a-zA-Z0-9._-]+$/.test(entry.path)||entry.path.split('/').some(s=>s==='.'||s==='..'))fail('invalid pinned path');
 const data=readFileSync(new URL(entry.path,base));
 if(data.length!==entry.bytes||hash('sha256',data)!==entry.sha256||gitBlob(data)!==entry.gitBlob)fail('source digest mismatch: '+entry.path);
 return data;
}
function replaceExact(html,old,next){if(html.split(old).length!==2)fail('exact source changed');return html.replace(old,()=>next)}
export function renderFullNativeTwoBucketsProof(){
 if(arguments.length)fail('no input accepted; fixed fictional proof only');
 if(manifest.schemaVersion!==1||manifest.template!==id||manifest.files.length!==26||manifest.fontLicenses.length!==2||manifest.designSource.repo!=='8bsite/car-wash-website-template'||manifest.designSource.commit!=='2c7ea9eb3ae5f1d8fcf5a2955515631dbf496f4c'||manifest.designSource.license!=='MIT')fail('manifest shape');
 const vendor=new URL('../vendor/',import.meta.url),licenseDir=new URL('./full-native-two-buckets-licenses/',import.meta.url);
 const files=new Map(manifest.files.map(e=>[e.path,pinned(e,vendor)]));
 const original=files.get('templates/two-buckets/index.html').toString('utf8');
 const base=renderNativeProspect(id,original,{sampleName:name}).html;
 let html=base;
 for(const [anchor,section]of sectionMarkup(base)){
  const values=slots[anchor],old=textNodes(section.markup).filter(n=>typeof n.text==='string'&&n.text.trim());
  if(!values||old.length!==values.length)fail('incomplete reviewed section '+anchor);
  let i=0;
  let markup=textNodes(section.markup).map(n=>{
   if(typeof n.text!=='string'||!n.text.trim())return n.tag??n.text;
   const [,lead,trail]=/^(\s*)[\s\S]*?(\s*)$/.exec(n.text);
   return lead+esc(values[i++])+trail;
  }).join('');
  if(i!==values.length)fail('incomplete text mapping '+anchor);
  markup=markup.replaceAll('Contact preview','Kontakt-Demo');
  if(anchor==='book'){
   for(const [a,b] of [
    ['name="name" type="text" autocomplete="name" required','name="name" type="text" autocomplete="off" value="Musterperson" readonly required'],
    ['name="mobile" type="tel" autocomplete="tel" required','name="mobile" type="tel" autocomplete="off" value="0000" readonly required'],
    ['name="day" type="date"','name="day" type="date" value="2000-01-01" readonly'],
    ['name="notes" rows="3"','name="notes" rows="3" readonly'],
    ['data-done="Thanks, we\'ll text you within the hour to confirm your slot."','data-done="Nur lokale Prüfung. Keine echte Buchung oder Nachricht."'],
    ['data-missing="Please add your name and a mobile number so we can confirm."','data-missing="Nur feste Musterwerte sind zulässig."']
   ])markup=replaceExact(markup,a,b);
  }
  if(anchor==='prices'){
   // Preserve the native CSS radio-board behavior, but replace every machine-readable
   // and visible price with non-price markers instead of real numeric offers.
   const oldPrices=/<data class="prices__price" value="\d+" data-small="£\d+" data-family="£\d+" data-large="£\d+">/g;
   if([...markup.matchAll(oldPrices)].length!==6)fail('unexpected price rows');
   markup=markup.replace(oldPrices,'<data class="prices__price" value="M" data-small="K" data-family="M" data-large="G">');
  }
  markup=markup.replace(/(<img\b[^>]*\balt=")([^"]+)(")/g,(_,p,value,q)=>p+'Illustratives Stockmotiv'+q);
  markup=markup.replaceAll('Open menu','Menü öffnen').replaceAll('Open the menu','Menü öffnen').replaceAll('Close menu','Menü schließen').replaceAll('aria-label="Main"','aria-label="Hauptmenü"').replaceAll('aria-label="Menu"','aria-label="Menü"').replaceAll('aria-label="Policies"','aria-label="Hinweise"').replaceAll('aria-label="Sections"','aria-label="Abschnitte"');
  html=html.replace(section.markup,()=>markup);
 }
 html=html.replace('<html lang="en">','<html lang="de">').replace(/<title>[\s\S]*?<\/title>/,'<title>'+name+' · Unabhängige Arbeitsprobe</title>').replace(/(<meta property="og:title" content=")[^"]*"/,'$1'+name+' · Unabhängige Arbeitsprobe"').replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,'$1Fiktive unabhängige Arbeitsprobe · ursprüngliche Stockmotive · keine Unternehmenssoftware."');
 // Prove all original slot/attribute positions and native CSS/runtime before
 // embedding exact local resource bytes. The fixed copy is not a real client map.
 const inventory=describeNativeProspectCoverage(id,original),mapped=describeNativeProspectCoverage(id,html);
 const coverage={template:id,sections:Object.fromEntries(Object.entries(inventory.sections).map(([a,s])=>[a,{text:s.text.map((expected,i)=>({expected,replacement:mapped.sections[a].text[i]})),attributes:s.attributes.map((v,i)=>({...v,replacement:mapped.sections[a].attributes[i].expected}))}]))};
 validateNativeProspectCoverage(id,original,coverage);
 const native=parseTemplate(id,original),reviewed=parseTemplate(id,html);
 if(JSON.stringify([...native.parts])!==JSON.stringify([...reviewed.parts])||native.runtime!==reviewed.runtime||native.notice!==reviewed.notice)fail('native CSS/runtime/notice changed');
 const assets=[];
 for(const entry of manifest.files.filter(x=>/\.(?:webp|woff2)$/.test(x.path))){
  const relative='../../'+entry.path;
  if(!html.includes(relative))fail('unused asset '+entry.path);
  const bytes=files.get(entry.path),type=entry.path.endsWith('.webp')?'image/webp':'font/woff2';
  const uri='data:'+type+';base64,'+bytes.toString('base64');
  html=html.replaceAll(relative,uri);
  assets.push({path:entry.path,bytes:entry.bytes,sha256:entry.sha256,gitBlob:entry.gitBlob});
 }
 if(assets.length!==23||html.includes('../../templates/')||html.includes('../../fonts/'))fail('unembedded asset');
 html=replaceExact(html,'data-8b-placeholder="form" class="book__form m-surface" action="#" method="post"','data-8b-placeholder="form" class="book__form m-surface"');
 // Preserve visible design credit and link to local license text, not an external destination.
 html=replaceExact(html,'href="https://8b.com/"','href="#mos-native-license"');
 const licenseTexts=[
  files.get('templates/two-buckets/LICENSE').toString('utf8'),
  files.get('templates/two-buckets/CREDITS.md').toString('utf8'),
  ...manifest.fontLicenses.map(e=>pinned(e,licenseDir).toString('utf8'))
 ];
 if(licenseTexts.some(s=>s.includes('-->')))fail('license comment delimiter');
 const attribution='<!--\n'+licenseTexts.join('\n\n')+'\n-->\n<details id="mos-native-license"><summary>Originaldesign und Lizenzen (lokal)</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(licenseTexts.join('\n\n'))+'</pre></details>';
 html=replaceExact(html,'</body>',attribution+'</body>');
 // Existing two scripts, hash-authorized by content. Never alter original runtime.
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 if(scripts.length!==2||scripts.some(m=>/\bsrc\s*=/i.test(m[1])))fail('script count');
 const hashes=scripts.map(m=>createHash('sha256').update(m[2]).digest('base64'));
 const oldPolicy=/content="default-src 'none'; script-src 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; media-src 'self'; form-action 'none'; connect-src 'none'; base-uri 'none'; object-src 'none'"/;
 if(!oldPolicy.test(html))fail('source policy changed');
 html=html.replace(oldPolicy,'content="default-src \'none\'; script-src '+hashes.map(h=>"'sha256-"+h+"'").join(' ')+'; style-src \'unsafe-inline\'; img-src data:; font-src data:; media-src \'none\'; form-action \'none\'; connect-src \'none\'; base-uri \'none\'; object-src \'none\'"');
 // Reverse only the embedded URI transport and prove the pinned native CSS,
 // section order and runtime stayed byte-identical. No omitted native scene.
 let normalized=html;
 for(const asset of assets){
  const type=asset.path.endsWith('.webp')?'image/webp':'font/woff2';
  normalized=normalized.replaceAll('data:'+type+';base64,'+files.get(asset.path).toString('base64'),'../../'+asset.path);
 }
 const finalNative=parseTemplate(id,normalized);
 if(JSON.stringify([...native.sections.keys()])!==JSON.stringify([...finalNative.sections.keys()])||JSON.stringify([...native.parts])!==JSON.stringify([...finalNative.parts])||native.runtime!==finalNative.runtime||native.notice!==finalNative.notice)fail('final native structure changed');
 for(const m of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)){
  if(/@import\b/i.test(m[1]))fail('CSS import');
  for(const u of m[1].matchAll(/url\(([^)]*)\)/gi))if(!/^(?:['"])?(?:data:|#)/.test(u[1].trim()))fail('CSS external resource');
 }
 const markup=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<style\b[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 if(/<(?:iframe|object|embed|base|video|audio|source)\b/i.test(markup)||/<a\b[^>]*\bhref="(?!#)/i.test(markup)||/<[^>]*\s(?:on[a-z]+|srcset|action|formaction)\s*=/i.test(markup))fail('external action');
 for(const m of markup.matchAll(/<[^>]*\s(?:src|href)="([^"]*)"/gi))if(!m[1].startsWith('#')&&!m[1].startsWith('data:image/')&&!m[1].startsWith('data:font/'))fail('external resource');
 const allInputs=[...markup.matchAll(/<input\b[^>]*>/gi)].map(m=>m[0]);
 const radioInputs=allInputs.filter(tag=>/type="radio"/.test(tag));
 if(JSON.stringify(radioInputs)!==JSON.stringify(['<input type="radio" name="size" value="small">','<input type="radio" name="size" value="family" checked>','<input type="radio" name="size" value="large">']))fail('unexpected native price board selectors');
 const fields=[...markup.matchAll(/<(?:input|textarea)\b[^>]*>/gi)].filter(m=>!/type="radio"/.test(m[0]));
 if(fields.length!==4||fields.some(m=>!m[0].includes(' readonly')))fail('unexpected editable field');
 const selects=[...markup.matchAll(/<select\b[^>]*>/gi)];
 if(selects.length!==2||selects.some(m=>!/name="(?:size|service)"/.test(m[0])))fail('unexpected choice');
 if([...markup.matchAll(/<form\b[^>]*>/gi)].length!==1)fail('unexpected form');
 // Standalone proof only, bounded by the existing 2 MiB artifact limit. No production routing or authority. Returned in memory only. Do not write to storage, route, upload or expose it.
 const bytes=Buffer.byteLength(html,'utf8');
 if(bytes>2*1024*1024)fail('bounded proof size');
 return {html,receipt:{template:id,synthetic:true,fullNative:true,sourceCommit:manifest.repositoryCommit,designSource:{...manifest.designSource},sourceBlob:gitBlob(Buffer.from(original)),contentHash:hash('sha256',Buffer.from(html)),bytes,sections:native.sections.size,mediaAssets:assets,licenseCount:licenseTexts.length,runtimeScripts:scripts.length,externalActions:false,published:false,storage:'none',browserQa:'not_run'}};
}
