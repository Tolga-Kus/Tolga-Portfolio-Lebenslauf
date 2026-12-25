import test from 'node:test';
import assert from 'node:assert/strict';
import {pilotInput,STATIONS} from './learning-pilot.mjs';
import {generatePage,exportProject,importBuilderProject} from '../programs/website-builder.mjs';
test('exactly three illustrative stations',()=>assert.deepEqual(Object.keys(STATIONS),['orientation','formats','consultation']));
test('all supported focus options use existing export generator',()=>{
 for(const focus of ['professional','technical','language']){
  const html=generatePage(pilotInput('Beispiel Akademie',focus));
  assert.match(html,/Beispiel Akademie/);assert.match(html,/Schritt 4 von 4/);assert.match(html,/Unveröffentlichter Entwurf/);
 }
});
test('untrusted brand escaped and malformed input rejected',()=>{
 const html=generatePage(pilotInput('<img src=x onerror=alert(1)>','technical'));
 assert.ok(!html.includes('<img src=x'));assert.match(html,/&lt;img/);
 assert.throws(()=>pilotInput(' ','technical'));assert.throws(()=>pilotInput('x','constructor'));assert.throws(()=>pilotInput('x'.repeat(71),'technical'));
});
test('page CSP lets the injected visitor assistant load its same-origin data',async()=>{
 // visitor-ai/build.py injects chat.mjs into every lab/*.html; it fetches ../visitor-ai/*.json from the same origin
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('./learning-pilot.html',import.meta.url),'utf8');
 const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
 const connect=csp.split(';').map(s=>s.trim()).find(s=>s.startsWith('connect-src'));
 assert.ok(!connect||/'self'/.test(connect),connect);
 assert.doesNotMatch(connect??'',/\*|https?:/);
});

test('learning project is editable in the shared builder without changing generated HTML or authorizing execution',()=>{
 for(const focus of ['professional','technical','language']){
  const input=pilotInput('Muster Akademie',focus),serialized=exportProject(input),project=importBuilderProject(serialized);
  assert.equal(project.page.audience,'Bildungsträger und Weiterbildungseinrichtungen');
  assert.equal(project.page.layout,'funnel');assert.equal(project.media,null);
  assert.equal(generatePage(project.page),generatePage(input));
  assert.equal(Object.hasOwn(project.page,'minorsInvolved'),false);
  assert.equal(Object.hasOwn(JSON.parse(serialized),'executionAuthorized'),false);
 }
});
