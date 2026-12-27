import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeUndertoneProof} from './full-native-undertone-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeUndertoneProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,12);assert.equal(p.receipt.mediaAssets.length,27);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,19);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,8);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Salon Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,20);
 assert.ok(p.receipt.bytes<=2*1024*1024,'bounded standalone only, no production authority');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeUndertoneProof({sampleName:'unknown'}),/no input accepted/));
test('fixed readonly form and no outbound actions',()=>{
 const {html}=renderFullNativeUndertoneProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,3);
 assert.match(html,/<select[^>]*name="service">\s*<option>Schnitt<\/option>\s*<option>Farbe<\/option>/);
 assert.match(html,/<select[^>]*name="day">\s*<option>Beliebig<\/option>\s*<option>Dienstag<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/form-action 'none'/);
});
