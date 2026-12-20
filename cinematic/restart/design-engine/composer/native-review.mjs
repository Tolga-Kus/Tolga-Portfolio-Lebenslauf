// Content-only review of the original licensed pages. Never reassemble the DOM.
// Source CSS, section structure, runtime and motion attributes are immutable. Optional local image preview replaces only pinned photo attributes.
import { replaceNativePhotos } from './native-media.mjs';
import { copy } from './native-copy.mjs';
import { sectionMarkup, textNodes, decode, esc } from './template.mjs';

export const DEMO_NOTICE = 'Fictional website concept — sample prices, people, locations and availability; no real bookings.';
const formNotice = 'Preview only — no message was sent.';
export function reviewNative(id, source, { assetBase = '../../', nativePaths = false, customerCopy = {}, mediaBindings = {} } = {}) {
  const review = copy[id];
  if (!review) throw Error('Editorial review missing: '+id);
  const originalSections = sectionMarkup(source);
  const updates = new Map();
  let changed = 0, reviewed = 0;
  for (const [anchor, section] of originalSections) {
    const edits = review[anchor] ?? {};
    const custom = customerCopy[anchor] ?? {};
    const nodes = textNodes(section.markup);
    let pos = 0;
    const markup = nodes.map(node => {
      if (!node.slot) return node.tag ?? node.text;
      const n = ++pos;
      reviewed++;
      if (!Object.hasOwn(edits, n) && !Object.hasOwn(custom, n)) return node.text;
      const original = decode(node.text);
      // Both editorial and customer slots must refer to the exact pinned original.
      for (const entry of [edits[n], custom[n]]) {
        if (entry && original !== entry[0]) throw Error(id+'#'+anchor+' slot '+n+' source changed');
      }
      const [, replacement] = custom[n] ?? edits[n];
      changed++;
      const [,lead,trail] = /^(\s*)[\s\S]*?(\s*)$/.exec(node.text);
      return lead + esc(replacement) + trail;
    }).join('');
    for (const n of new Set([...Object.keys(edits), ...Object.keys(custom)])) if (Number(n)>pos) throw Error(id+'#'+anchor+' missing slot '+n);
    updates.set(anchor,replaceNativePhotos(markup,mediaBindings[anchor]));
  }
  for(const anchor of new Set([...Object.keys(review), ...Object.keys(customerCopy), ...Object.keys(mediaBindings)])) if(!updates.has(anchor)) throw Error(id+' missing section '+anchor);
  let html = source;
  for(const [anchor,section] of originalSections) html=html.replace(section.markup,()=>updates.get(anchor));
  const contact = [...originalSections.values()].findLast(s=>['contact','book','visit'].includes(s.id))?.anchor ?? [...originalSections.keys()].at(-1);
  // Only preview-specific contact targets and status text are changed. All form elements and their layout remain.
  html = html.replace(/<a\b[^>]*>/gi, tag => {
    if (/data-8b-credit/.test(tag)) return tag;
    return tag.replace(/\shref="(?:tel:|mailto:|https?:\/\/)[^"]*"/i, ' href="#'+contact+'"');
  });
  // The actual form and runtime remain. Fail closed even if scripts are disabled.
  html = html.replace(/<head>/, '<head>\n<meta name="robots" content="noindex, nofollow">\n<meta http-equiv="Content-Security-Policy" content="form-action \'none\'; connect-src \'none\'; base-uri \'none\'">');
  const title = id+' · Fictional website concept';
  html = html.replace(/<title>[\s\S]*?<\/title>/,()=>'<title>'+esc(title)+'</title>')
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,(_,p)=>p+esc(DEMO_NOTICE)+'"')
    .replace(/(<meta property="og:title" content=")[^"]*"/g,(_,p)=>p+esc(title)+'"');
  // Keep the original display and animations. A short existing intro advertises the fictional nature;
  // the contact note remains visible even if a visitor follows a deep link.
  html=html.replace(/(<body[^>]*>)/, '$1\n<!-- MASCHINE OS: reviewed fictional portfolio concept, not a business listing. -->');
  // Preserve contact links' original layout but replace reserved example numbers and email labels.
  html=html.replace(/(<a\b[^>]*data-8b-placeholder="(?:phone|email)"[^>]*>)([^<]*)(<\/a>)/g,(_,a,_old,b)=>a+'Contact preview'+b);
  html=html.replace(/\sdata-sent="[^"]*"/g,' data-sent="'+formNotice+'"');
  // The native runtime is not edited. Capture submit in the preview only and use the native status element.
  html=html.replace('</body>', '<script data-mos-preview-safety>document.addEventListener("submit",function(e){e.preventDefault();e.stopImmediatePropagation();var f=e.target;var s=f.querySelector("[role=status]");if(!s){s=document.createElement("p");s.setAttribute("role","status");f.append(s)}s.hidden=false;s.textContent="Preview only — no message was sent.";},true);</script>\n</body>');
  // All original image references retain the same files at the public template path;
  // this alias is relative to design-engine/branchen/<id> and keeps fonts unchanged.
  if(!nativePaths) html=html.replace(/(?<=["'\s(,])img\//g, assetBase+'templates/'+id+'/img/');
  html=html.replaceAll('../../fonts/',assetBase+'fonts/');
  return {html, reviewed, changed};
}
