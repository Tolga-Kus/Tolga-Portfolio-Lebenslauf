// Static quality gate for generated sites (no browser): structure, accessibility basics, offline-only
// resources, token-only colours, reduced motion, honesty markers. Returns findings; build fails on any.
import {branch,contrastReport} from './tokens.mjs';

const HEX=/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const expand=h=>(h.length===4?'#'+[...h.slice(1)].map(c=>c+c).join(''):h).toLowerCase();
// Honesty: phrases that claim social proof the generator cannot know.
const FAKE_PROOF=/(\d[\d.,]*\s*(\+|plus)?\s*(zufriedene|glückliche)\s+kunden|★{3,}|5\s*sterne|testsieger|ausgezeichnet als|nr\.\s*1\b)/i;

function count(re,s){return (s.match(re)||[]).length;}

export function checkHtml(html,branchId){
 if(typeof html!=='string'||!html)throw Error('HTML fehlt.');
 const tokens=branch(branchId);
 const f=[];
 const need=(ok,code,detail)=>{if(!ok)f.push({code,detail});};
 need(/^<!doctype html>/i.test(html.trim()),'doctype','<!doctype html> fehlt');
 need(/<html[^>]*\slang="de"/i.test(html),'lang','<html lang="de"> fehlt');
 need(/<meta[^>]+name="viewport"[^>]+width=device-width/i.test(html),'viewport','meta viewport fehlt');
 need(/<title>[^<]{3,70}<\/title>/i.test(html),'title','<title> fehlt oder zu lang');
 need(/<meta[^>]+name="description"[^>]+content="[^"]{30,170}"/i.test(html),'description','meta description 30–170 Zeichen fehlt');
 need(count(/<h1[\s>]/gi,html)===1,'h1','genau eine <h1> erwartet');
 need(/<main[\s>]/i.test(html),'main','<main> fehlt');
 need(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]+default-src 'none'/i.test(html),'csp','strikte CSP fehlt');
 for(const img of html.match(/<img\b[^>]*>/gi)||[]){
  need(/\salt="[^"]*"/i.test(img),'img-alt',img.slice(0,80));
  need(/\swidth="\d+"/i.test(img)&&/\sheight="\d+"/i.test(img),'img-size',img.slice(0,80));
 }
 // Offline only: no resource from another origin (links to other sites are allowed, loads are not).
 const loads=[...html.matchAll(/<(?:script|img|source|iframe|video|audio|link)\b[^>]*?\s(?:src|href|srcset)="([^"]*)"/gi)].map(m=>m[1]);
 const cssUrls=[...html.matchAll(/url\(\s*['"]?([^'")]+)/gi)].map(m=>m[1]);
 for(const u of [...loads,...cssUrls])need(!/^(?:https?:)?\/\//i.test(u),'external-resource',u);
 need(!/@import\s/i.test(html),'css-import','@import nicht erlaubt');
 // The generated HTML must not include decorative links to missing or ambiguous fragment destinations.
 const tags=[...html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').matchAll(/<([a-z][\w-]*)\b[^>]*>/gi)];
 const ids=tags.map(m=>m[0].match(/\sid="([^"]+)"/i)?.[1]).filter(Boolean);
 for(const tag of tags.filter(m=>m[1].toLowerCase()==='a')){
  const fragment=tag[0].match(/\shref="#([^"]+)"/i)?.[1];
  if(fragment)need(ids.filter(id=>id===fragment).length===1,'fragment-target',fragment);
 }
 // Colours: only design tokens.
 const allowed=new Set(Object.values(tokens.color).map(c=>c.toLowerCase()));
 const used=new Set((html.match(HEX)||[]).map(expand));
 for(const c of used)need(allowed.has(c),'off-token-colour',c);
 // Motion must be switchable off.
 if(/@keyframes|animation\s*:|transition\s*:/i.test(html))need(/prefers-reduced-motion\s*:\s*reduce/i.test(html),'reduced-motion','Bewegung ohne prefers-reduced-motion');
 // Interactive elements are reachable and labelled.
 for(const b of html.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi)||[])need(/>\s*[^<\s][\s\S]*<\/button>$/i.test(b)||/aria-label="[^"]+"/i.test(b),'button-name',b.slice(0,80));
 need(!/\son[a-z]+="/i.test(html),'inline-handler','inline-Eventhandler nicht erlaubt');
 need(!FAKE_PROOF.test(html.replace(/<[^>]+>/g,' ')),'fake-proof','Behauptete Bewertungen/Kundenzahlen');
 for(const r of contrastReport(branchId))need(r.ratio>=4.5,'contrast',`${r.fg}/${r.bg} ${r.ratio}`);
 return f;
}

export function assertQuality(html,branchId,label='Seite'){
 const f=checkHtml(html,branchId);
 if(f.length)throw Error(`${label}: Qualitätsprüfung rot — `+f.map(x=>`${x.code} (${x.detail})`).join('; '));
 return true;
}
