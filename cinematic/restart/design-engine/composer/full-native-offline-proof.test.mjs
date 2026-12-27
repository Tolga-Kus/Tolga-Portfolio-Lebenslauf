import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderFullNativeOfflineProof} from './full-native-offline-proof.mjs';
import {parseTemplate} from './template.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
const original=readFileSync(new URL('../vendor/templates/murmur/index.html',import.meta.url),'utf8');

test('full native fictional proof is deterministic, bounded, and has no customer input',()=>{
 const a=renderFullNativeOfflineProof(),b=renderFullNativeOfflineProof();
 assert.deepEqual(a,b);assert.equal(hash(a.html),a.receipt.contentHash);
 assert.equal(a.receipt.sections,12);assert.equal(a.receipt.mediaAssets.length,15);
 assert.equal(a.receipt.licenseCount,4);assert.equal(a.receipt.runtimeScripts,2);
 assert.equal(a.receipt.published,false);assert.equal(a.receipt.externalActions,false);
 assert.equal(a.receipt.storage,'none');assert.equal(a.receipt.browserQa,'not_run');
 assert.ok(a.receipt.bytes<2*1024*1024);assert.match(a.html,/Muster Prozessstudio Nord/);
 for(const arg of [{sampleName:'Real Company'},{template:'murmur'},null,undefined])assert.throws(()=>renderFullNativeOfflineProof(arg),/no input accepted/);
});
test('all original 11 image and 4 font bytes embed exactly; normalized CSS and runtime remain original',()=>{
 const {html,receipt}=renderFullNativeOfflineProof();let reversed=html;
 for(const asset of receipt.mediaAssets){
  const bytes=readFileSync(new URL('../vendor/'+asset.path,import.meta.url));
  assert.equal(bytes.length,asset.bytes);assert.equal(hash(bytes),asset.sha256);
  const mime=asset.path.endsWith('.webp')?'image/webp':'font/woff2';
  const uri='data:'+mime+';base64,'+bytes.toString('base64');
  assert.ok(html.includes(uri),asset.path);
  reversed=reversed.replaceAll(uri,'../../'+asset.path);
 }
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,11);
 assert.equal(receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,4);
 const before=parseTemplate('murmur',original),after=parseTemplate('murmur',reversed);
 assert.deepEqual([...before.parts],[...after.parts]);
 assert.deepEqual([...before.sections.keys()],[...after.sections.keys()]);
 assert.equal(before.runtime,after.runtime);assert.equal(before.notice,after.notice);
});
test('only local readonly form, full license notices and exact CSP-hashed runtime',()=>{
 const {html}=renderFullNativeOfflineProof();
 const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)[1];
 for(const d of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'","img-src data:","font-src data:"])assert.ok(policy.includes(d));
 const scriptPolicy=policy.split(';').find(d=>d.trim().startsWith('script-src'));
 assert.doesNotMatch(scriptPolicy,/unsafe-inline|unsafe-eval/);
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
 for(const s of scripts)assert.ok(scriptPolicy.includes("'sha256-"+createHash('sha256').update(s[1]).digest('base64')+"'"));
 assert.equal(scripts.length,2);
 const fields=[...html.matchAll(/<(?:input|textarea)\b[^>]*>/gi)];assert.equal(fields.length,4);assert.ok(fields.every(m=>/\breadonly\b/.test(m[0])));
 assert.match(html,/data-mos-preview-safety/);assert.doesNotMatch(html,/<a\b[^>]*href="(?!#)/);
 assert.match(html,/href="#mos-native-license"/);
 for(const license of ['../vendor/templates/murmur/LICENSE','../vendor/templates/murmur/CREDITS.md','./full-native-licenses/gabarito-OFL.txt','./full-native-licenses/rethinksans-OFL.txt'])assert.ok(html.includes(readFileSync(new URL(license,import.meta.url),'utf8')));
 assert.doesNotMatch(html,/chat[\s_-]*gpt/i);
});
