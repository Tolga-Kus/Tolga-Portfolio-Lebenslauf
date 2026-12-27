// V95: deterministic ZIP without dependencies. No provider writes.
import {createHash} from 'node:crypto';
import {buildProductKit} from './customer-product-factory.mjs';
export function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}return (crc^0xffffffff)>>>0}
export function storedZip(files,utf8){
 if(!Array.isArray(files)||files.length<1||files.length>16)throw Error('Dateiliste');
 const out=[],central=[],names=new Set();
 const u16=(a,v)=>a.push(v&255,(v>>>8)&255);
 const u32=(a,v)=>a.push(v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255);
 const append=(a,b)=>{for(const n of b)a.push(n)};
 let total=0;
 for(const f of files){
  if(typeof f?.name!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,80}$/.test(f.name)||names.has(f.name)||typeof f.content!=='string')throw Error('Datei');
  names.add(f.name);
  const name=utf8(f.name),data=utf8(f.content),size=data.length,crc=crc32(data),offset=out.length;
  total+=size;if(total>2*1024*1024)throw Error('Archivlimit');
  // ZIP stored method, UTF-8 flag, DOS date 2026-01-01, fixed time.
  u32(out,0x04034b50);u16(out,20);u16(out,0x800);u16(out,0);u16(out,0);u16(out,0x5c21);u32(out,crc);u32(out,size);u32(out,size);u16(out,name.length);u16(out,0);append(out,name);append(out,data);
  u32(central,0x02014b50);u16(central,20);u16(central,20);u16(central,0x800);u16(central,0);u16(central,0);u16(central,0x5c21);u32(central,crc);u32(central,size);u32(central,size);u16(central,name.length);u16(central,0);u16(central,0);u16(central,0);u16(central,0);u32(central,0);u32(central,offset);append(central,name);
 }
 const start=out.length;append(out,central);u32(out,0x06054b50);u16(out,0);u16(out,0);u16(out,files.length);u16(out,files.length);u32(out,central.length);u32(out,start);u16(out,0);
 return Uint8Array.from(out);
}
const sha=x=>createHash('sha256').update(x).digest('hex');
export function buildShopHandoff(input){
 const kit=buildProductKit(input);
 const archive=Buffer.from(storedZip(kit.files,s=>Buffer.from(s,'utf8')));
 const archiveSha256=sha(archive),filename='RampenControl_DE-TR_1.0.zip';
 const handoff={schemaVersion:1,productId:kit.manifest.productId,version:kit.manifest.version,template:kit.manifest.template,channel:'shopify',operation:'draft_with_digital_download',title:'MASCHINE OS – RampenControl DE/TR 1.0',filename,bytes:archive.length,archiveSha256,manifestSha256:kit.manifestSha256,releaseState:'local_package_ready',shopProductId:null,shopVariantId:null,shopAttachmentVerified:false,downloadChecksumVerified:false,checkoutVerified:false,publicationVerified:false,priceApproved:false,legalApproved:false,externalExecution:false};
 const idempotencyKey=sha(JSON.stringify([handoff.productId,handoff.version,handoff.channel,archiveSha256]));
 return {handoff:{...handoff,idempotencyKey},archiveBase64:archive.toString('base64')};
}
