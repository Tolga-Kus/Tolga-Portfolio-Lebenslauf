import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeOndaProof} from './full-native-onda-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeOndaProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,12);assert.equal(p.receipt.mediaAssets.length,35);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,26);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,9);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Designstudio Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,27);
 assert.ok(p.receipt.bytes>2*1024*1024&&p.receipt.bytes<=4*1024*1024,'standalone only, cannot enter 2 MiB production renderer');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeOndaProof({sampleName:'unknown'}),/no input accepted/));
test('both fixed readonly forms and no outbound actions',()=>{
 const {html}=renderFullNativeOndaProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,5);
 assert.equal((html.match(/<form\b/g)||[]).length,2);
 assert.match(html,/<select[^>]*name="topic">\s*<option>Eine Marke<\/option>\s*<option>Ein Produkt<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/value="news@example.invalid" readonly/);
 assert.match(html,/form-action 'none'/);
});
