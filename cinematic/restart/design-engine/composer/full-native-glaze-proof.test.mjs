import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderFullNativeGlazeProof} from './full-native-glaze-proof.mjs';
import {parseTemplate} from './template.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const original=readFileSync(new URL('../vendor/templates/glaze/index.html',import.meta.url),'utf8');

test('full native fictional proof is deterministic, bounded, and has no customer input',()=>{
 const a=renderFullNativeGlazeProof(),b=renderFullNativeGlazeProof();
 assert.deepEqual(a,b);assert.equal(hash(a.html),a.receipt.contentHash);
 assert.equal(a.receipt.sections,12);assert.equal(a.receipt.mediaAssets.length,23);
 assert.equal(a.receipt.licenseCount,5);assert.equal(a.receipt.runtimeScripts,2);
 assert.equal(a.receipt.published,false);assert.equal(a.receipt.externalActions,false);
 assert.equal(a.receipt.storage,'none');assert.equal(a.receipt.browserQa,'not_run');
 assert.ok(a.receipt.bytes<2*1024*1024);assert.match(a.html,/Muster Nagel Nord/);
 for(const arg of [{sampleName:'Real Company'},{template:'murmur'},null,undefined])assert.throws(()=>renderFullNativeGlazeProof(arg),/no input accepted/);
});
test('all original 14 image and 9 font bytes embed exactly; normalized CSS and runtime remain original',()=>{
 const {html,receipt}=renderFullNativeGlazeProof();let reversed=html;
 for(const asset of receipt.mediaAssets){
  const bytes=readFileSync(new URL('../vendor/'+asset.path,import.meta.url));
  assert.equal(bytes.length,asset.bytes);assert.equal(hash(bytes),asset.sha256);
  const mime=asset.path.endsWith('.webp')?'image/webp':'font/woff2';
  const uri='data:'+mime+';base64,'+bytes.toString('base64');
  assert.ok(html.includes(uri),asset.path);
  reversed=reversed.replaceAll(uri,'../../'+asset.path);
 }
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,14);
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,9);
 const before=parseTemplate('glaze',original),after=parseTemplate('glaze',reversed);
 assert.deepEqual([...before.parts],[...after.parts]);
 assert.deepEqual([...before.sections.keys()],[...after.sections.keys()]);
 assert.equal(before.runtime,after.runtime);assert.equal(before.notice,after.notice);
});
test('only fixed local filters, full license notices and exact CSP-hashed runtime',()=>{
 const {html}=renderFullNativeGlazeProof();
 const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1];
 for(const d of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'","img-src data:","font-src data:"])assert.ok(policy.includes(d));
 const scriptPolicy=policy.split(';').find(d=>d.trim().startsWith('script-src'));
 assert.doesNotMatch(scriptPolicy,/unsafe-inline|unsafe-eval/);
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
 for(const s of scripts)assert.ok(scriptPolicy.includes("'sha256-"+createHash('sha256').update(s[1]).digest('base64')+"'"));
 assert.equal(scripts.length,2);
 const fields=[...html.matchAll(/<(?:input|textarea)\b[^>]*>/gi)];assert.equal(fields.length,3);assert.ok(fields.every(m=>/\breadonly\b/.test(m[0])));
 assert.equal([...html.matchAll(/<form\b[^>]*>/gi)].length,1);assert.doesNotMatch(html,/<form\b[^>]*(?:action|method)=/i);
 assert.equal([...html.matchAll(/<select\b[^>]*>/gi)].length,2);
 assert.match(html,/data-mos-preview-safety/);assert.doesNotMatch(html,/<a\b[^>]*href="(?!#)/);
 assert.match(html,/href="#mos-native-license"/);
 for(const license of ['../vendor/templates/glaze/LICENSE','../vendor/templates/glaze/CREDITS.md','./full-native-glaze-licenses/gabarito-OFL.txt','./full-native-glaze-licenses/onest-OFL.txt','./full-native-glaze-licenses/onest-embedded-copyright.txt'])assert.ok(html.includes(readFileSync(new URL(license,import.meta.url),'utf8')));
 assert.doesNotMatch(html,/chat[\s_-]*gpt/i);
});
