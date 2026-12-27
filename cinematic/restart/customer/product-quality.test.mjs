import test from 'node:test';
import assert from 'node:assert/strict';
import {buildShopHandoff,storedZip} from '../visitor-ai/customer-product-handoff.mjs';
import {buildProductKit} from '../visitor-ai/customer-product-factory.mjs';
import {inspectProductArchive} from './product-quality.mjs';
const input={template:'rampencontrol-de-tr'};
const kit=()=>buildProductKit(input);
const zip=files=>storedZip(files,s=>new TextEncoder().encode(s));
test('V116 actual generated delivery ZIP: all five files, hashes, ten logic tests',async()=>{
 const p=buildShopHandoff(input),bytes=new Uint8Array(Buffer.from(p.archiveBase64,'base64'));
 const proof=await inspectProductArchive(bytes,p.handoff.manifestSha256);
 assert.equal(proof.archiveSha256,p.handoff.archiveSha256);
 assert.equal(proof.manifestSha256,p.handoff.manifestSha256);
 assert.equal(proof.files.length,5);assert.equal(proof.logicTestsPassed,10);
 assert.equal(proof.browserVerified,false);assert.equal(proof.publicationVerified,false);
});
test('V116 rejects malformed ZIP, extra entries, reordered files, wrong manifest and edited content',async()=>{
 const files=kit().files,bytes=zip(files);
 const bad=bytes.slice();bad[40]^=1;
 for(const archive of [bad,bytes.slice(0,-1),zip([...files,{name:'extra.txt',content:'x'}]),zip([...files].reverse()),zip(files.map(f=>f.name==='ANLEITUNG.md'?{...f,content:f.content+'altered'}:f))])await assert.rejects(inspectProductArchive(archive));
 await assert.rejects(inspectProductArchive(bytes,'0'.repeat(64)));
});
test('V116 rejects a newly archived manifest without a matching file list',async()=>{
 const files=kit().files.map(f=>f.name==='manifest.json'?{...f,content:JSON.stringify({...JSON.parse(f.content),files:[]})}:f);
 await assert.rejects(inspectProductArchive(zip(files)));
});
