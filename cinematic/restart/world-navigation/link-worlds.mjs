// MASCHINE OS: connect existing industry/service pages to audited, locally built 3D experiences.
// Build-time only, no runtime data access, no fake agent activity, no changes to the customer gateway.
import {readFile,writeFile,access} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {cinematicPresets} from '../programs/cinematic-scenes.mjs';

export const services=Object.freeze({
 logistik:'galerie',office:'galerie',sales:'karussell',shop:'karussell',social:'kinosaal',
 web:'galerie',dev:'galerie',automation:'karussell',production:'kinosaal',control:'galerie'
});
export const industries=Object.freeze({
 barber:'karussell',grooming:'karussell',fashion:'galerie',pet:'karussell',moving:'galerie',
 sushi:'karussell',tattoo:'galerie',vineyard:'galerie',interior:'galerie',perfume:'karussell',
 surf:'karussell',renovation:'galerie'
});
const labels=Object.freeze({galerie:'3D-Leistungsgalerie erleben',karussell:'3D-Produktkarussell erleben',kinosaal:'3D-Kino und Showreel erleben'});
const assertOnce=(s,a)=>assert.equal(s.split(a).length,2,'Expected one anchor: '+a);
const replace=(s,a,b)=>{assertOnce(s,a);return s.replace(a,b)};
const link=(id,prefix='./')=>{
 if(!Object.hasOwn(labels,id))throw Error('Unknown experience');
 return '<a class="cta" data-world-experience="'+id+'" href="'+prefix+'vorlagen/'+id+'/">'+labels[id]+'</a>';
};
const section=(id)=>'<section aria-label="Passende Erlebniswelt"><h2>Design in Bewegung.</h2><p>Interaktive Designstudie: lokale 3D-Animation, keine Live-Agenten oder Kundenaufträge. Die 2D-Ansicht bleibt jederzeit verfügbar.</p><p>'+link(id)+' · <a href="./vorlagen/'+id+'/?ansicht=2d">2D öffnen</a> · <a href="./vorlagen/">Alle 3D-Designs</a></p></section>';
const root=resolve(process.argv[2]||'public');
const content=JSON.parse(await readFile(new URL('../refine/content.json',import.meta.url),'utf8'));
assert.deepEqual(Object.keys(services).sort(),content.map(x=>x.id).sort());
assert.deepEqual(Object.keys(industries).sort(),cinematicPresets.map(x=>x.id).sort());
for(const scene of Object.keys(labels))await access(join(root,'design/vorlagen',scene,'index.html'));
const indexPath=join(root,'design/index.html');
let index=await readFile(indexPath,'utf8');
const lib='<a class="cta" href="./vorlagen/">Freie 3D-Schablonen (Open Source)</a>';
index=replace(index,lib,lib.replace('class="cta"','id="open-source-3d" class="cta"'));
let count=0;
for(const [prefix,mapping,cta] of [['leistung-',services,'Visuellen Ablauf erleben'],['vorlage-',industries,'Interaktive Vorlage öffnen']]){
 for(const [id,scene] of Object.entries(mapping)){
  const name=prefix+id+'.html';
  const page=join(root,'design',name);
  let html=await readFile(page,'utf8');
  assert.ok(!html.includes('data-world-experience'),name+' duplicate');
  html=replace(html,'<footer>',section(scene)+'<footer>');
  await writeFile(page,html);
  assertOnce(await readFile(page,'utf8'),'data-world-experience="'+scene+'"');
  const tile='<a class="cta" href="./'+name+'">'+cta+'</a>';
  index=replace(index,tile,tile+link(scene));
  count++;
 }
}
await writeFile(indexPath,index);
assert.equal((index.match(/data-world-experience=/g)||[]).length,count);
assert.equal(count,22);
// Link from the existing homepage design section without adding 3D code or a new main entry bundle.
const homePath=join(root,'index.html');
const home=await readFile(homePath,'utf8');
const anchor='<a class="btn btn-primary" href="./design/">Designwelt öffnen ↗</a>';
await writeFile(homePath,replace(home,anchor,anchor+'<a class="btn btn-ghost" href="./design/#open-source-3d">3D-Designbibliothek ↗</a>'));
console.log('PASS: 22 service/industry pages + catalogue + homepage linked to locally built 3D templates.');
