import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderFullNativeSillageProof} from './full-native-sillage-proof.mjs';
import {parseTemplate} from './template.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const original=readFileSync(new URL('../vendor/templates/sillage/index.html',import.meta.url),'utf8');

test('full native fictional proof is deterministic, bounded, and has no customer input',()=>{
 const a=renderFullNativeSillageProof(),b=renderFullNativeSillageProof();
 assert.deepEqual(a,b);assert.equal(hash(a.html),a.receipt.contentHash);
 assert.equal(a.receipt.sections,12);assert.equal(a.receipt.mediaAssets.length,26);
 assert.equal(a.receipt.licenseCount,4);assert.equal(a.receipt.runtimeScripts,2);
 assert.equal(a.receipt.published,false);assert.equal(a.receipt.externalActions,false);
 assert.equal(a.receipt.storage,'none');assert.equal(a.receipt.browserQa,'not_run');
 assert.ok(a.receipt.bytes<2*1024*1024);assert.match(a.html,/Muster Agentur Nord/);
 for(const arg of [{sampleName:'Real Company'},{template:'murmur'},null,undefined])assert.throws(()=>renderFullNativeSillageProof(arg),/no input accepted/);
});
test('all original 22 image and 4 font bytes embed exactly; normalized CSS and runtime remain original',()=>{
 const {html,receipt}=renderFullNativeSillageProof();let reversed=html;
 for(const asset of receipt.mediaAssets){
  const bytes=readFileSync(new URL('../vendor/'+asset.path,import.meta.url));
  assert.equal(bytes.length,asset.bytes);assert.equal(hash(bytes),asset.sha256);
  const mime=asset.path.endsWith('.webp')?'image/webp':'font/woff2';
  const uri='data:'+mime+';base64,'+bytes.toString('base64');
  assert.ok(html.includes(uri),asset.path);
  reversed=reversed.replaceAll(uri,'../../'+asset.path);
 }
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,22);
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,4);
 const before=parseTemplate('sillage',original),after=parseTemplate('sillage',reversed);
 assert.deepEqual([...before.parts],[...after.parts]);
 assert.deepEqual([...before.sections.keys()],[...after.sections.keys()]);
 assert.equal(before.runtime,after.runtime);assert.equal(before.notice,after.notice);
});
test('only fixed local filters, full license notices and exact CSP-hashed runtime',()=>{
 const {html}=renderFullNativeSillageProof();
 const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1];
 for(const d of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'","img-src data:","font-src data:"])assert.ok(policy.includes(d));
 const scriptPolicy=policy.split(';').find(d=>d.trim().startsWith('script-src'));
 assert.doesNotMatch(scriptPolicy,/unsafe-inline|unsafe-eval/);
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
 for(const s of scripts)assert.ok(scriptPolicy.includes("'sha256-"+createHash('sha256').update(s[1]).digest('base64')+"'"));
 assert.equal(scripts.length,2);
 const fields=[...html.matchAll(/<(?:input|textarea)\b[^>]*>/gi)];assert.equal(fields.length,6);assert.ok(fields.every(m=>/type="radio" name="works-filter"/.test(m[0])));assert.doesNotMatch(html,/<form\b|<textarea\b/i);
 assert.match(html,/data-mos-preview-safety/);assert.doesNotMatch(html,/<a\b[^>]*href="(?!#)/);
 assert.match(html,/href="#mos-native-license"/);
 for(const license of ['../vendor/templates/sillage/LICENSE','../vendor/templates/sillage/CREDITS.md','./full-native-sillage-licenses/instrumentsans-OFL.txt','./full-native-sillage-licenses/mozillaheadline-OFL.txt'])assert.ok(html.includes(readFileSync(new URL(license,import.meta.url),'utf8')));
 assert.doesNotMatch(html,/chat[\s_-]*gpt/i);
});

// The desktop studio uses a narrow four-column grid. Do not reintroduce the
// oversized unbreakable fictional heading that caused the 1440px overflow.
test('studio heading fits the original short-copy slot without altering CSS',()=>{
 const {html}=renderFullNativeSillageProof();
 const studio=html.match(/<section class="studio" id="studio"[\s\S]*?<\/section>/)[0];
 assert.match(studio,/<h2 class="m-text-2" data-8b-motion="trail">Studio als Idee<\/h2>/);
 assert.doesNotMatch(studio,/Studiokonzept/);
});
