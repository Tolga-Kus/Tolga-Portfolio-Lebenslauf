import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeFellgateProof} from './full-native-fellgate-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeFellgateProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,12);assert.equal(p.receipt.mediaAssets.length,34);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,26);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,8);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Informationsbüro Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,26);
 assert.ok(p.receipt.bytes<=2*1024*1024,'bounded standalone only, no production authority');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeFellgateProof({sampleName:'unknown'}),/no input accepted/));
test('fixed readonly form and no outbound actions',()=>{
 const {html}=renderFullNativeFellgateProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,4);
 assert.match(html,/<select[^>]*name="matter">\s*<option>Information<\/option>\s*<option>Übersicht<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/form-action 'none'/);
});
