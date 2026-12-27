import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeTwoBucketsProof} from './full-native-two-buckets-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeTwoBucketsProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,12);assert.equal(p.receipt.mediaAssets.length,23);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,17);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,6);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Fahrzeugpflege Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,17);
 assert.ok(p.receipt.bytes<=2*1024*1024,'bounded standalone only, no production authority');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeTwoBucketsProof({sampleName:'unknown'}),/no input accepted/));
test('exact size marker controls, fixed readonly form and no outbound actions',()=>{
 const {html}=renderFullNativeTwoBucketsProof();
 assert.equal((html.match(/<data class="prices__price" value="M" data-small="K" data-family="M" data-large="G">M<\/data>/g)||[]).length,6);
 assert.equal((html.match(/<input type="radio" name="size" value="(?:small|family|large)"/g)||[]).length,3);
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,4);
 assert.match(html,/<select[^>]*name="size">\s*<option>Klein<\/option>\s*<option selected>Mittel<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/value="2000-01-01" readonly/);
 assert.match(html,/form-action 'none'/);
});
