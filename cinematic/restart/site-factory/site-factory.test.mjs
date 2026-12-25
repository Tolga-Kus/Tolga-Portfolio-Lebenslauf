import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {BRANCHES,branch,contrast,contrastReport} from './tokens.mjs';
import {checkHtml,assertQuality} from './quality.mjs';
import {renderSite} from './site.mjs';
import {appIntakeHtml} from './app-intake-hero.mjs';
import {buildSiteFactory} from './build.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const ids=Object.keys(BRANCHES);

test('tokens: every branch passes WCAG AA for all text pairs',()=>{
 for(const id of ids)for(const r of contrastReport(id))assert.ok(r.ratio>=4.5,`${id} ${r.fg}/${r.bg} ${r.ratio}`);
 assert.equal(Math.round(contrast('#000000','#ffffff')),21);
 assert.throws(()=>branch('__proto__'));assert.throws(()=>branch('unknown'));
});

test('DESIGN.md mentions exactly the token colours of its branch',async()=>{
 for(const id of ids){
  const md=await readFile(join(here,'design',`${id}.design.md`),'utf8');
  for(const hex of Object.values(BRANCHES[id].color))assert.ok(md.toLowerCase().includes(hex),`${id} md lacks ${hex}`);
  assert.match(md,/tokens win/);assert.match(md,/Ehrlichkeit/);
 }
});

test('rendered sites pass the quality gate',()=>{
 for(const id of ids){const h=renderSite(id);assert.deepEqual(checkHtml(h,id),[]);assert.match(h,/Beispieltext/);}
});

test('quality gate rejects external resources, off-token colours, fake proof, missing motion guard',()=>{
 const ok=renderSite('barber');
 const codes=h=>checkHtml(h,'barber').map(f=>f.code);
 assert.ok(codes(ok.replace('</main>','<img src="https://cdn.example/x.jpg" alt="x" width="1" height="1"></main>')).includes('external-resource'));
 assert.ok(codes(ok.replace('</style>','a{background:url(//evil.example/a.png)}</style>')).includes('external-resource'));
 assert.ok(codes(ok.replace('</style>','b{color:#ff00ff}</style>')).includes('off-token-colour'));
 assert.ok(codes(ok.replace('</main>','<p>Über 500 zufriedene Kunden</p></main>')).includes('fake-proof'));
 assert.ok(codes(ok.replace('</main>','<p>★★★★★</p></main>')).includes('fake-proof'));
 assert.ok(codes(ok.replaceAll(/prefers-reduced-motion:\s*reduce/g,'min-width:1px')).includes('reduced-motion'));
 assert.ok(codes(ok.replace('</main>','<h1>Zwei</h1></main>')).includes('h1'));
 assert.ok(codes(ok.replace('</main>','<img src="a.jpg"></main>')).includes('img-alt'));
 assert.ok(codes(ok.replace('</main>','<a onclick="x()">x</a></main>')).includes('inline-handler'));
 assert.ok(codes(ok.replace(' lang="de"','')).includes('lang'));
 assert.throws(()=>assertQuality(ok.replace('</style>','b{color:#123456}</style>'),'barber'),/off-token-colour/);
});

test('renderer escapes content and the intake hero validates input',()=>{
 const c={...sampleContent(),headline:'<script>alert(1)</script>'};
 const h=renderSite('praxis',c);
 assert.ok(!h.includes('<script>'));assert.match(h,/&lt;script&gt;/);
 assert.throws(()=>appIntakeHtml({initial:'ABC',widgets:[]}));
 assert.throws(()=>appIntakeHtml({initial:'A',widgets:[[1,2]]}));
});
function sampleContent(){return {brand:'B',initial:'B',label:'L',headline:'H',lead:'Beispieltext lead lead lead lead lead lead',cta:'C',services:[['a','b'],['c','d'],['e','f'],['g','h']],steps:['1','2','3'],faq:[['q','a']],widgets:[['1','a'],['2','b'],['3','c'],['4','d']]};}

test('build writes pages, DESIGN.md copies and overview',async()=>{
 const out=await mkdtemp(join(tmpdir(),'sf-'));
 try{
  await buildSiteFactory(out);
  const files=(await readdir(out)).sort();
  assert.deepEqual(files,['barber.html','design','handwerk.html','index.html','praxis.html']);
  assert.deepEqual((await readdir(join(out,'design'))).sort(),ids.map(i=>`${i}.design.md`).sort());
 }finally{await rm(out,{recursive:true,force:true});}
});

test('all branch links resolve to real, unique local targets',()=>{
 for(const id of ids){
  const h=renderSite(id);
  const local=[...h.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)].map(m=>m[1]);
  const targets=[...h.matchAll(/<[a-z][^>]*\sid="([^"]+)"/g)].map(m=>m[1]);
  for(const anchor of local)assert.equal(targets.filter(x=>x===anchor).length,1,id+' '+anchor);
 }
});
test('contact offers a selectable local sample, not a second self-link or actual booking',()=>{
 for(const id of ids){
  const h=renderSite(id);
  assert.match(h,/id="kontakt"[^>]*>[\s\S]*?name="demo-service"/);
  assert.match(h,/Keine Buchung, kein Versand und keine Dateneingabe/);
  assert.match(h,/Vorlagenhinweis/);
  assert.ok(!h.includes('<form'));
  assert.ok(!h.includes('<script'));
 }
});
test('quality checker rejects missing and duplicate local fragment destinations',()=>{
 const h=renderSite('barber');
 assert.ok(checkHtml(h.replace('</main>','<a href="#missing-target">Test</a></main>'),'barber').some(f=>f.code==='fragment-target'));
 assert.ok(checkHtml(h.replace('</main>','<p id="kontakt">Test</p></main>'),'barber').some(f=>f.code==='fragment-target'));
});
