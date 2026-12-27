// Trusted fixed master + escaped customer text. No arbitrary HTML/JS or URL input.
const limits=Object.freeze({brand:44,hero:65,intro:280,tower:65,towerText:280,district:65,districtText:280});
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function personalizeCity(master,brief){
 if(typeof master!=='string'||master.length>40000||!master.includes('AUREL / Night City — MASCHINE OS Design Study'))throw Error('Master ungültig.');
 if(!brief||typeof brief!=='object'||Array.isArray(brief)||Object.keys(brief).length!==7)throw Error('Briefing ungültig.');
 let output=master;
 for(const [key,max] of Object.entries(limits)){
  const value=Object.hasOwn(brief,key)?brief[key]:null;
  if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f\u007f]/.test(value))throw Error('Textfeld prüfen: '+key);
  const pattern=new RegExp('(<(?:span|h1|h2|p) data-copy="'+key+'">)[\\s\\S]*?(</(?:span|h1|h2|p)>)','g');
  if([...output.matchAll(pattern)].length!==1)throw Error('Master-Slot fehlt: '+key);
  output=output.replace(pattern,(_,start,end)=>start+escape(value.trim())+end);
 }
 output=output.replace('<title>AUREL / Night City — MASCHINE OS Design Study</title>','<title>'+escape(brief.brand.trim())+' — Architektur-Entwurf</title>');
 return output;
}
export const cityExample=Object.freeze({brand:'AUREL',hero:'Above the city.',intro:'Eine Stadt als digitales Erlebnis. Entdecken Sie Architektur, Licht und räumliche Tiefe.',tower:'Rise higher.',towerText:'Eine eigenständig entworfene Silhouette. Beleuchtete Fassaden und gestaffelte Ebenen.',district:'Space in motion.',districtText:'Wechseln Sie die Kameraperspektive oder die Tageszeit. Eine illustrative prozedurale Stadt.'});
