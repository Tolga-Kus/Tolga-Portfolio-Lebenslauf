// V74.2: bounded, read-only search across tenant text documents. No model calls.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const LIMITS=Object.freeze({folders:12,documents:20,depth:4,hits:15});
const fold=s=>s.toLocaleLowerCase('de');
export async function searchKnowledge({client,token,tenant,query,isCurrent=()=>true}){
 if(typeof token!=='string'||!token||!uuid.test(tenant||'')||typeof query!=='string'||!query.trim()||query.length>150||/[\x00-\x1f]/.test(query))throw Error('Ungültige Dokumentensuche.');
 const result={state:client?'ok':'disabled',folders:0,documents:0,failed:0,limited:false,hits:[]};
 if(!client)return result;
 const check=()=>{if(!isCurrent())throw Error('Suche abgebrochen.')};
 const needle=fold(query.trim()),queue=[{id:null,path:[],depth:0}],seen=new Set(),docs=[];
 while(queue.length&&result.folders<LIMITS.folders){
  check();
  const folder=queue.shift();
  if(seen.has(folder.id)){result.limited=true;continue}
  seen.add(folder.id);result.folders++;
  let rows;
  try{
   rows=await client.list(token,tenant,folder.id);
   if(!Array.isArray(rows)||rows.length>100||rows.some(r=>r?.tenant_id!==tenant||r.parent_id!==folder.id||!uuid.test(r.id||'')||!['folder','document'].includes(r.kind)||typeof r.name!=='string'||r.name.length>120))throw Error('Ungültige Ordnerantwort.');
  }catch{result.failed++;continue}
  check();
  if(rows.length===100)result.limited=true;
  for(const node of rows){
   const path=[...folder.path,node.name];
   if(node.kind==='folder'){
    if(folder.depth<LIMITS.depth&&queue.length<LIMITS.folders)queue.push({id:node.id,path,depth:folder.depth+1});
    else result.limited=true;
   }else if(docs.length<LIMITS.documents)docs.push({node,path});
   else result.limited=true;
  }
 }
 if(queue.length)result.limited=true;
 for(const {node,path} of docs){
  check();
  let doc;
  try{
   doc=await client.preview(token,tenant,node.parent_id,node.id);
   if(doc?.tenant_id!==tenant||doc.id!==node.id||doc.parent_id!==node.parent_id||doc.kind!=='document'||doc.name!==node.name||typeof doc.body!=='string'||new TextEncoder().encode(doc.body).length>32768)throw Error('Ungültige Dokumentantwort.');
  }catch{result.failed++;continue}
  check();result.documents++;
  const lines=doc.body.split(/\r\n|\n|\r/);
  let matches=0;
  for(let i=0;i<lines.length;i++){
   const at=fold(lines[i]).indexOf(needle);
   if(at===-1)continue;
   if(result.hits.length>=LIMITS.hits||matches>=3){result.limited=true;break}
   const start=Math.max(0,at-70);
   result.hits.push({path:path.join(' / '),line:i+1,excerpt:(start?'…':'')+lines[i].slice(start,at+needle.length+100)+(lines[i].length>at+needle.length+100?'…':'')});matches++;
  }
 }
 check();
 return result;
}
export function knowledgeReport(result){
 if(result.state==='disabled')return 'Dokumentensuche nicht freigeschaltet.';
 const lines=['Jarvis – lokale Dokumentensuche',result.folders+' Ordner geprüft (inkl. Hauptordner), '+result.documents+' Dokumente erfolgreich gelesen.',result.hits.length+' angezeigte Texttreffer.'];
 if(result.failed)lines.push(result.failed+' Abrufe fehlgeschlagen. Ergebnisse sind unvollständig.');
 if(result.limited)lines.push('Suchlimit erreicht. Weitere Treffer oder Dokumente können vorhanden sein.');
 for(const h of result.hits)lines.push('\nQuelle: '+h.path+' · Zeile '+h.line+'\n'+h.excerpt);
 if(!result.hits.length)lines.push('Keine Treffer im erfolgreich geprüften Umfang. Das ist kein Nachweis, dass der Begriff im gesamten Unternehmen fehlt.');
 lines.push('\nNur TXT, Markdown und CSV. Keine semantische KI-Auswertung, keine externen Aktionen oder Modellübertragung.');
 return lines.join('\n');
}
