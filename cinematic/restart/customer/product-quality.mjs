// V116: independently inspect deterministic delivery archives before download.
// No provider calls; no extraction to disk; no executable content is evaluated.
const names=['rampencontrol.html','ANLEITUNG.md','beispiele.csv','tests.json','manifest.json'];
const fail=()=>{throw Error('Produktarchiv oder Qualitätsnachweis ungültig.');};
const sha=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('');
const crc32=bytes=>{let crc=0xffffffff;for(const b of bytes){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;};
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const decode=bytes=>utf8.decode(bytes);
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
export async function inspectProductArchive(bytes,expectedManifestHash=null){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>2097152)fail();
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
 const end=bytes.length-22;
 if(u32(end)!==0x06054b50||u16(end+4)!==0||u16(end+6)!==0||u16(end+8)!==5||u16(end+10)!==5||u16(end+20)!==0)fail();
 const central=u32(end+16),centralSize=u32(end+12);
 if(central<1||central+centralSize!==end)fail();
 let pos=0,cp=central;
 const files=new Map();
 for(const name of names){
  if(pos+30>central||cp+46>end||u32(pos)!==0x04034b50||u32(cp)!==0x02014b50)fail();
  const size=u32(pos+18),crc=u32(pos+14),n=u16(pos+26),cn=u16(cp+28);
  if(u16(pos+4)!==20||u16(pos+6)!==0x800||u16(pos+8)!==0||u16(pos+28)!==0||size!==u32(pos+22)||size>150000||n!==name.length||pos+30+n+size>central)fail();
  if(u16(cp+4)!==20||u16(cp+6)!==20||u16(cp+8)!==0x800||u16(cp+10)!==0||u32(cp+16)!==crc||u32(cp+20)!==size||u32(cp+24)!==size||cn!==n||u16(cp+30)!==0||u16(cp+32)!==0||u16(cp+34)!==0||u32(cp+42)!==pos||cp+46+cn>end)fail();
  const filename=bytes.subarray(pos+30,pos+30+n);
  if(decode(filename)!==name||!same(filename,bytes.subarray(cp+46,cp+46+cn)))fail();
  const data=bytes.subarray(pos+30+n,pos+30+n+size);
  if(crc32(data)!==crc)fail();
  files.set(name,{bytes:data,content:decode(data),sha256:await sha(data)});
  pos+=30+n+size;cp+=46+cn;
 }
 if(pos!==central||cp!==end)fail();
 const mf=files.get('manifest.json'),manifest=JSON.parse(mf.content),tests=JSON.parse(files.get('tests.json').content);
 if(expectedManifestHash!==null&&mf.sha256!==expectedManifestHash)fail();
 if(manifest.productId!=='DEU-20261214-LOG-01'||manifest.version!=='1.0'||manifest.template!=='rampencontrol-de-tr'||manifest.status!=='local_kit_generated'||manifest.externalExecution!==false||manifest.publicationVerified!==false||!Array.isArray(manifest.files)||manifest.files.length!==4)fail();
 for(const name of names.slice(0,4)){
  const matches=manifest.files.filter(x=>x?.name===name),file=files.get(name);
  if(matches.length!==1||matches[0].bytes!==file.bytes.length||matches[0].sha256!==file.sha256)fail();
 }
 if(tests.scope!=='deterministic_logic_only'||tests.browserVerified!==false||!Array.isArray(tests.cases)||tests.cases.length!==10||new Set(tests.cases.map(t=>t?.name)).size!==10||tests.cases.some(t=>typeof t?.name!=='string'||t.pass!==true))fail();
 return {productId:manifest.productId,version:manifest.version,manifestSha256:mf.sha256,archiveSha256:await sha(bytes),files:names.map(name=>({name,bytes:files.get(name).bytes.length,sha256:files.get(name).sha256})),logicTestsPassed:10,browserVerified:false,publicationVerified:false};
}
