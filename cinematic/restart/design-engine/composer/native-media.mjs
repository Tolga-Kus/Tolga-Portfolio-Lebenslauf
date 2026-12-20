// Local-only raster previews. No external URL, network request, upload or publication.
import { decode, esc } from './template.mjs';
const pattern=()=>/<img\b[^>]*\ssrc="(img\/[^"]+)"[^>]*>/g;
export function nativePhotoSlots(markup){
  return [...markup.matchAll(pattern())].map((m,i)=>({index:i+1,expected:m[1],sampleAlt:decode(/\salt="([^"]*)"/.exec(m[0])?.[1]??'')}));
}
const MAX_IMAGE=2_000_000, MAX_TOTAL=12_000_000;
function imageBytes(data){
  if(typeof data!=='string'||data.length>Math.ceil(MAX_IMAGE/3)*4+40)throw Error('Bild zu groß oder ungültig');
  const match=/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if(!match||match[2].length%4!==0)throw Error('Nur lokale PNG-, JPEG- oder WebP-Bilder');
  const bytes=atob(match[2]);
  const valid=match[1]==='png'?bytes.startsWith('\x89PNG\r\n\x1a\n'):match[1]==='jpeg'?bytes.startsWith('\xff\xd8\xff'):bytes.startsWith('RIFF')&&bytes.slice(8,12)==='WEBP';
  if(!valid||bytes.length>MAX_IMAGE)throw Error('Bildformat ungültig oder Bild zu groß');
  return bytes.length;
}
export function projectNativeMedia(input,baseline){
  if(!Array.isArray(input)||input.length>265)throw Error('Ungültige Bildliste');
  const pinned=new Map(baseline.rows.filter(r=>r.kind==='media').map(r=>[r.id,r]));
  const bindings=Object.create(null),seen=new Set();let bytes=0;
  for(const image of input){
    const row=pinned.get(image?.id);
    if(!row||seen.has(row.id)||image.templateId!==baseline.templateId||image.source!==baseline.source||image.expected!==row.expected)throw Error('Bildposition passt nicht zur Vorlage');
    if(typeof image.alt!=='string'||image.alt.length>180||!image.alt.trim()||/[<>\u0000-\u001f]/.test(image.alt))throw Error('Bildbeschreibung fehlt oder ist ungültig');
    bytes+=imageBytes(image.data);
    if(bytes>MAX_TOTAL)throw Error('Lokale Bilder zusammen höchstens 12 MB');
    seen.add(row.id);
    (bindings[row.anchor]??=Object.create(null))[row.index]=image;
  }
  return {bindings,applied:seen.size};
}
export function replaceNativePhotos(markup,slots={}){
  let index=0;
  const out=markup.replace(pattern(),(tag,src)=>{
    const image=slots[++index];if(!image)return tag;
    if(src!==image.expected)throw Error('Originalbild geändert');
    let updated=tag.replace(/\ssrc="[^"]*"/,()=> ' src="'+esc(image.data)+'"').replace(/\ssrcset="[^"]*"/g,'');
    const alt=' alt="'+esc(image.alt)+'"';
    return /\salt="[^"]*"/.test(updated)?updated.replace(/\salt="[^"]*"/,()=>alt):updated.replace(/>$/,()=>alt+'>');
  });
  for(const n of Object.keys(slots))if(Number(n)>index)throw Error('Bildposition fehlt');
  return out;
}
