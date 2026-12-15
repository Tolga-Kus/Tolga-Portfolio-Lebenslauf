import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {crc32,storedZip,buildShopHandoff} from './customer-product-handoff.mjs';
import {buildProductKit} from './customer-product-factory.mjs';
import {handleCapabilityRequest} from './customer-capabilities.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const input={template:'rampencontrol-de-tr'};
test('V95 ZIP has reproducible bytes, valid central directory and exact UTF-8 product contents',()=>{
 const kit=buildProductKit(input),p=buildShopHandoff(input),h=p.handoff,zip=Buffer.from(p.archiveBase64,'base64');
 assert.deepEqual(p,buildShopHandoff(input));
 assert.equal(sha(zip),h.archiveSha256);assert.equal(zip.length,h.bytes);
 assert.equal(sha(JSON.stringify([h.productId,h.version,h.channel,h.archiveSha256])),h.idempotencyKey);
 assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
 assert.equal(zip.readUInt16LE(zip.length-12),5);
 const central=zip.readUInt32LE(zip.length-6);
 let pos=0,cp=central;
 for(const f of kit.files){
  assert.equal(zip.readUInt32LE(pos),0x04034b50);
  assert.equal(zip.readUInt16LE(pos+8),0);
  assert.equal(zip.readUInt32LE(cp),0x02014b50);
  assert.equal(zip.readUInt32LE(cp+42),pos);
  const size=zip.readUInt32LE(pos+18),nl=zip.readUInt16LE(pos+26),start=pos+30+nl;
  assert.equal(zip.subarray(pos+30,start).toString('utf8'),f.name);
  const data=zip.subarray(start,start+size);
  assert.deepEqual(data,Buffer.from(f.content,'utf8'));
  assert.equal(zip.readUInt32LE(pos+14),crc32(data));
  assert.equal(zip.readUInt32LE(cp+16),crc32(data));
  assert.equal(zip.readUInt32LE(cp+20),size);
  assert.equal(zip.subarray(cp+46,cp+46+nl).toString('utf8'),f.name);
  pos=start+size;cp+=46+nl;
 }
 assert.equal(pos,central);assert.equal(cp,zip.length-22);
 assert.equal(crc32(Buffer.from('123456789')),0xcbf43926);
 assert.equal(h.manifestSha256,kit.manifestSha256);
 assert.equal(h.releaseState,'local_package_ready');assert.equal(h.shopProductId,null);assert.equal(h.shopVariantId,null);
 for(const key of ['shopAttachmentVerified','downloadChecksumVerified','checkoutVerified','publicationVerified','priceApproved','legalApproved','externalExecution'])assert.equal(h[key],false);
});
test('V95 prevents path traversal, duplicate files, unbounded archive and invented approval',()=>{
 for(const bad of [[],[{name:'../a',content:'x'}],[{name:'a',content:'x'},{name:'a',content:'y'}],[{name:'a',content:'x'.repeat(2100000)}]])assert.throws(()=>storedZip(bad,s=>Buffer.from(s)));
 assert.throws(()=>buildShopHandoff({...input,publish:true}));
});
test('V95 handoff is tenant-authorized and never executes an external action',async()=>{
 const tenantId='11111111-1111-4111-8111-111111111111';let memberships=[{tenantId,role:'owner'}];
 const readAccount=async()=>({status:200,body:{memberships}});
 const invoke=body=>handleCapabilityRequest({readAccount,body,mode:'run'});
 const body={tenantId,id:'product.handoff.generate',input};
 assert.equal((await invoke({...body,tenantId:'22222222-2222-4222-8222-222222222222'})).status,403);
 assert.equal((await invoke({...body,input:{...input,price:59}})).status,400);
 const r=await invoke(body);assert.equal(r.status,200);assert.equal(r.body.externalExecution,false);assert.equal(r.body.output.handoff.publicationVerified,false);
 memberships=[];assert.equal((await invoke(body)).status,403);
});
