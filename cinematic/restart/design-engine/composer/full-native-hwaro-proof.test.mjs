import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeHwaroProof} from './full-native-hwaro-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeHwaroProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,13);assert.equal(p.receipt.mediaAssets.length,131);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,37);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,94);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Restaurant Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,36);
 assert.ok(p.receipt.bytes>2*1024*1024&&p.receipt.bytes<=8*1024*1024,'standalone only, cannot enter 2 MiB production renderer');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeHwaroProof({sampleName:'unknown'}),/no input accepted/));
test('fixed readonly form, original responsive image and no outbound actions',()=>{
 const {html}=renderFullNativeHwaroProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,5);
 assert.equal((html.match(/<select\b/g)||[]).length,3);
 assert.match(html,/<select[^>]*name="room">\s*<option>Ansicht A<\/option>\s*<option>Ansicht B<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/value="2000-01-01" readonly/);
 assert.match(html,/srcset="data:image\/webp;base64,[A-Za-z0-9+/=]+ 190w, data:image\/webp;base64,[A-Za-z0-9+/=]+ 340w"/);
 assert.match(html,/form-action 'none'/);
});
