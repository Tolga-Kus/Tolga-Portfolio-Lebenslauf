// The opaque preview sandbox cannot reliably fetch fonts by CORS. Embed only
// installed same-site WOFF2 assets; preserve every subset and reuse it per tab.
const FONT_URL=/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2\b/g;
const MAX_DOCUMENT_FONTS=128, MAX_CACHED_FONTS=192, CONCURRENCY=6;
export function createPreviewFontEmbedder(load){
 const cache=new Map();
 function get(url){
  if(cache.has(url))return cache.get(url);
  if(cache.size>=MAX_CACHED_FONTS)cache.delete(cache.keys().next().value);
  const pending=Promise.resolve().then(()=>load(url)).then(data=>{
   if(typeof data!=='string'||data.length>350000||!/^data:font\/woff2;base64,[A-Za-z0-9+/]+={0,2}$/.test(data))throw Error('Ungültige Design-Schrift');
   return data;
  });
  cache.set(url,pending);
  pending.catch(()=>{if(cache.get(url)===pending)cache.delete(url)});
  return pending;
 }
 return async html=>{
  const urls=[...new Set(html.match(FONT_URL)||[])];
  if(urls.length>MAX_DOCUMENT_FONTS)throw Error('Zu viele Design-Schriften');
  const replacements=new Map();let cursor=0,failure;
  async function worker(){
   while(!failure&&cursor<urls.length){
    const url=urls[cursor++];
    try{replacements.set(url,await get(url))}
    catch(error){failure=error}
   }
  }
  await Promise.all(Array.from({length:Math.min(CONCURRENCY,urls.length)},worker));
  if(failure)throw failure;
  return html.replace(FONT_URL,url=>replacements.get(url));
 };
}
