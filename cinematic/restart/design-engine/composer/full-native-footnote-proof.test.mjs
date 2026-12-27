import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {renderFullNativeFootnoteProof} from './full-native-footnote-proof.mjs';
test('fixed source proof preserves every original asset and scene',()=>{
 const p=renderFullNativeFootnoteProof();
 assert.equal(p.receipt.contentHash,createHash('sha256').update(p.html).digest('hex'));
 assert.equal(p.receipt.sections,13);assert.equal(p.receipt.mediaAssets.length,126);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.webp')).length,23);
 assert.equal(p.receipt.mediaAssets.filter(a=>a.path.endsWith('.woff2')).length,103);
 assert.equal(p.receipt.externalActions,false);assert.equal(p.receipt.published,false);
 assert.equal(p.receipt.browserQa,'not_run');assert.match(p.html,/Muster Bewegungsraum Nord/);
 assert.equal((p.html.match(/<img\b/g)||[]).length,24);
 assert.ok(p.receipt.bytes>2*1024*1024&&p.receipt.bytes<=8*1024*1024,'standalone only, cannot enter 2 MiB production renderer');
});
test('refuses arbitrary caller content',()=>assert.throws(()=>renderFullNativeFootnoteProof({sampleName:'unknown'}),/no input accepted/));
test('fixed readonly form and no outbound actions',()=>{
 const {html}=renderFullNativeFootnoteProof();
 assert.equal((html.match(/<(?:input|textarea)\b[^>]* readonly/g)||[]).length,4);
 assert.match(html,/<select[^>]*name="topic">\s*<option>Information<\/option>\s*<option>Übersicht<\/option>/);
 assert.match(html,/<select[^>]*name="time">\s*<option>Beliebig<\/option>\s*<option>Option A<\/option>/);
 assert.doesNotMatch(html,/<form\b[^>]*\b(?:action|method)\s*=/);
 assert.match(html,/form-action 'none'/);
});
