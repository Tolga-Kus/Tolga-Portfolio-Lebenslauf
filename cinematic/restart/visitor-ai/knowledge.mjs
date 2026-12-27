// Shared deterministic retrieval; only curated public content, never private files or DOM.
const stop=new Set('aber alle also auch auf aus bei bin bis das dass dem den der des die dir doch dort durch ein eine einer eines einem einen er es für gibt habe haben hier ich ihr im in ist kann kannst keine man mehr mich mit nach nicht noch nur oder sein sind sie so soll und uns unser vom von vor war was welche welcher welches wenn wer wie will wir wird wo zu zum zur the and for with what how can you your this that are does tell about'.split(' '));
function normalize(s){return String(s||'').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/ß/g,'ss')}
function terms(s){return [...new Set((normalize(s).match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(w=>!stop.has(w)))].slice(0,40)}
export function safePath(path){return typeof path==='string'&&/^\/(?:|(?:business|functions|saas|workspace|lab)\/(?:[a-z0-9-]+\.html)?)$/.test(path)}
export function searchKnowledge(records,query,limit=4){
 const words=terms(query);if(!words.length)return [];
 const phrase=normalize(query).trim().replace(/[?!.,]+$/,'');
 return records.filter(r=>safePath(r.path)).map(r=>{
  const title=normalize(r.title),tags=normalize(r.tags),desc=normalize(r.description);
  let score=words.reduce((n,w)=>n+(title.includes(w)?5:0)+(tags.includes(w)?3:0)+(desc.includes(w)?1:0),0);
  if(phrase.length>=7&&title.includes(phrase))score+=12;
  if(/^(was ist|what is) (maschine os|jarvis)/.test(phrase)&&r.path==='/')score+=24;
  if(/(kosten|preis|angebot|cost|pricing)/.test(phrase)&&r.path==='/business/pilot.html')score+=5;
  return {r,score};
 }).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score).slice(0,Math.max(1,Math.min(5,limit))).map(({r})=>r);
}
export function promptContext(records,query){return searchKnowledge(records,query,3).map(({title,path,kind,description,limit})=>({title,path,kind,description:description.slice(0,650),limit:limit.slice(0,300)}))}
export async function loadKnowledge(){const res=await fetch(new URL('./knowledge-data.json',import.meta.url));if(!res.ok)throw Error('Katalog nicht erreichbar');return res.json()}
export function mountKnowledge(root,base,records){
 const box=root.querySelector('#knowledge-search'),form=box.querySelector('form'),out=box.querySelector('#knowledge-results'),status=box.querySelector('#knowledge-status');
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 form.onsubmit=e=>{e.preventDefault();out.replaceChildren();const q=box.querySelector('input').value.trim();const matches=searchKnowledge(records,q);
 status.textContent=matches.length?matches.length+' passende öffentliche Einträge · keine KI-generierte Antwort.':'Keine passenden Einträge. Nutzen Sie andere Stichwörter oder den freien KI-Chat.';
 for(const r of matches){const card=mk('article');card.className='knowledge-card';const a=mk('a','Quelle öffnen ↗');a.href=new URL(r.path.slice(1),base).href;card.append(mk('small',r.kind),mk('h3',r.title),mk('p',r.description),mk('p','Einordnung: '+r.limit),a);out.append(card)}
 };
 box.dataset.ready='true';status.textContent=records.length+' öffentliche Wissenseinträge verfügbar.';
}
