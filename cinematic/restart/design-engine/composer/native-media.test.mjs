import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nativeDraftPreview} from './native-draft.mjs';
import {parseTemplate} from './template.mjs';
import {projectNativeMedia,replaceNativePhotos} from './native-media.mjs';
const registry=JSON.parse(readFileSync(new URL('../registry.json',import.meta.url)));
const draft={topic_title:'Kundenprojekt',hero:{headline:'Individuelle Beratung aus Celle',subheadline:'Gemeinsam planen wir Ihr nächstes Projekt.'},problem:'Problem',solution:'Lösung',benefits:['Vorteil'],how_it_works:['Schritt'],faq:[{question:'Frage?',answer:'Antwort'}],cta:'Kontakt aufnehmen'};
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGMM6FnFwMDAxMDAwMDAAAASGAGKGJLlIwAAAABJRU5ErkJggg==';
function fixture(t=registry.templates[0]){
  const source=readFileSync(new URL('../vendor/'+t.path+'index.html',import.meta.url),'utf8');
  const before=nativeDraftPreview(draft,registry,source,t.id),r=before.baseline.rows.find(r=>r.kind==='media');
  return {source,before,image:{id:r.id,templateId:t.id,source:before.baseline.source,expected:r.expected,data:png,alt:'Eigenes Foto & Beschreibung'}};
}
test('265 source-pinned photo slots; local photos work for all twelve complete native layouts',()=>{
  let total=0;
  for(const t of registry.templates){
    const {source,before,image}=fixture(t);
    total+=before.baseline.rows.filter(r=>r.kind==='media').length;
    const after=nativeDraftPreview(draft,registry,source,t.id,'/design-engine/',null,[image]);
    assert.ok(after.html.includes(png),t.id);assert.match(after.html,/Eigenes Foto &amp; Beschreibung/);
    const a=parseTemplate(t.id,after.html), b=parseTemplate(t.id,before.html);
    assert.deepEqual([...a.sections.keys()],[...b.sections.keys()]);
    assert.deepEqual([...a.parts],[...b.parts]);assert.equal(a.runtime,b.runtime);
    assert.equal(after.report.mediaApplied,1);assert.equal(after.report.publishable,false);
    assert.match(after.html,/form-action 'none'/);
  }
  assert.equal(total,265);
});
test('rejects remote links, SVG, incorrect MIME header, stale source and duplicate image slots',()=>{
  const {before,image}=fixture();
  const validate=x=>projectNativeMedia(x,before.baseline);
  assert.throws(()=>validate([image,image]));
  for(const patch of [{source:'changed'},{expected:'img/other.png'},{id:'missing'},{data:'https://example.com/image.jpg'},{data:'data:image/svg+xml;base64,PHN2Zz4='},{data:'data:image/png;base64,YWJjZA=='},{alt:'<script>'}]){
    assert.throws(()=>validate([{...image,...patch}]));
  }
});
test('replacement removes stale srcset only and keeps dimensions and animation attributes',()=>{
  const {image}=fixture();
  const tag='<img src="'+image.expected+'" srcset="img/old.webp 2x" width="100" height="200" data-8b-motion="stamp" alt="Old">';
  const replaced=replaceNativePhotos(tag,{1:image});
  assert.equal(replaced,'<img src="'+png+'" width="100" height="200" data-8b-motion="stamp" alt="Eigenes Foto &amp; Beschreibung">');
});
