import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativePipitProof} from './full-native-pipit-proof.mjs';
test('exact fixed fictional proof preserves native bytes and assets',()=>{
 const p=renderFullNativePipitProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,12);assert.equal(p.receipt.mediaAssets.length,26);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,21);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,5);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Sprachraum Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,21);
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativePipitProof({sampleName:'unknown'}),/no input accepted/));
test('fixed readonly form and no outbound actions',()=>{
 const {html}=renderFullNativePipitProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,3);
 assert.match(html,/<select[^>]*name="age">\s*<option>Ablauf<\/option>\s*<option>Information<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/form-action 'none'/);
});
