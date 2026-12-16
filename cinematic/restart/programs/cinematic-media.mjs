// V122: local, bounded raster media slots for reusable cinematic transformations.
export const MAX_IMAGE_BYTES=2*1024*1024;
const types=new Set(['image/jpeg','image/png','image/webp']);
export function validateRaster(data){
 if(typeof data!=='string'||data.length>Math.ceil(MAX_IMAGE_BYTES/3)*4+40)throw Error('Bild zu groß.');
 const m=/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
 if(!m||m[2].length%4!==0)throw Error('Nur eingebettete JPEG-, PNG- und WebP-Bilder.');
 const size=m[2].length/4*3-(m[2].endsWith('==')?2:m[2].endsWith('=')?1:0);
 if(size<12||size>MAX_IMAGE_BYTES)throw Error('Bildgröße ungültig.');
 const head=atob(m[2].slice(0,20));
 const valid=m[1]==='image/jpeg'?head.charCodeAt(0)===255&&head.charCodeAt(1)===216&&head.charCodeAt(2)===255:m[1]==='image/png'?head.slice(0,8)==='\x89PNG\r\n\x1a\n':head.slice(0,4)==='RIFF'&&head.slice(8,12)==='WEBP';
 if(!valid)throw Error('Dateityp stimmt nicht.');
 return data;
}
export function validateMedia(value){
 if(value===null||value===undefined)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==2||!Object.hasOwn(value,'before')||!Object.hasOwn(value,'after'))throw Error('Zwei Bilder erforderlich.');
 return {before:validateRaster(value.before),after:validateRaster(value.after)};
}
export async function readRaster(file){
 if(!file||!types.has(file.type)||file.size>MAX_IMAGE_BYTES||file.size<12)throw Error('JPEG, PNG oder WebP bis 2 MiB wählen.');
 const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return validateRaster('data:'+file.type+';base64,'+btoa(binary));
}
export const transformationManifest=Object.freeze({
 id:'cinematic-transformation',version:1,quality:'prototype',assetSlots:Object.freeze(['before','after']),
 timeline:Object.freeze(['establish','transform','reveal']),interactions:Object.freeze(['scroll','before','after']),
 fallback:'manual-comparison',integrations:Object.freeze([]),
});
export function mediaScene(media){
 const m=validateMedia(media);if(!m)throw Error('Bilder fehlen.');
 const html='<section class="media-story" aria-label="Visueller Vorher-Nachher-Vergleich"><div class="media-sticky"><div class="media-kicker">01 / TRANSFORMATION</div><div class="media-switch"><input type="radio" name="media-mode" id="media-scroll" checked><label for="media-scroll">Scroll</label><input type="radio" name="media-mode" id="media-before"><label for="media-before">Vorher</label><input type="radio" name="media-mode" id="media-after"><label for="media-after">Nachher</label><div class="media-stage"><img class="media-photo before" src="'+m.before+'" alt="Vorher-Aufnahme"><img class="media-photo after" src="'+m.after+'" alt="Nachher-Aufnahme"><span class="media-marker">VORHER / NACHHER</span></div></div><p class="media-note">Eigene Bildaufnahmen · illustrative Überblendung, keine garantierte reale Veränderung. Alternativ die beiden Zustände direkt wählen.</p></div></section>';
 const css='.media-story{padding:0;background:transparent;margin-top:24px;color:inherit}.media-sticky{padding:clamp(12px,3vw,24px);background:#101820;border:1px solid #53606e;border-radius:20px;color:#f5f2eb}.media-kicker,.media-marker{letter-spacing:.14em;font-size:12px;font-weight:650}.media-switch{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:16px}.media-switch label{cursor:pointer;margin-right:8px}.media-switch input:focus-visible+label{outline:2px solid #e8c999;outline-offset:3px}.media-stage{position:relative;overflow:hidden;width:100%;aspect-ratio:16/10;border-radius:12px;background:#0b0e13}.media-photo{position:absolute;width:100%;height:100%;inset:0;object-fit:contain;display:block}.media-photo.after{opacity:0;transition:opacity .45s}.media-marker{position:absolute;bottom:0;left:0;padding:12px;background:#000b;color:#fff}.media-note{font-size:13px;color:#d4d7da}#media-after:checked~.media-stage .after{opacity:1}#media-before:checked~.media-stage .after{opacity:0}@supports(animation-timeline:view()){ @media(min-height:600px) and (prefers-reduced-motion:no-preference){.media-story{height:170vh;view-timeline-name:--mos-reveal;view-timeline-axis:block}.media-sticky{position:sticky;top:12px}.media-stage{max-height:60vh}#media-scroll:checked~.media-stage .after{animation:media-reveal linear both;animation-timeline:--mos-reveal;animation-range:entry 100% exit 0%;transition:none}@keyframes media-reveal{from{opacity:0}to{opacity:1}}}}@media(prefers-reduced-motion:reduce){.media-photo{animation:none!important;transition:none!important}}';
 return {html,css};
}
