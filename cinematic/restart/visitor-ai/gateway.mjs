import http from 'node:http';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const data=JSON.parse(readFileSync(new URL('./advisor-data.json',import.meta.url),'utf8'));
const origins=new Set(['https://maschine-os-portfolio-preview.onrender.com','https://maschine-os-portfolio.onrender.com']);
const system='Du bist Jarvis, ein öffentlicher KI-Assistent von MASCHINE OS. Antworte in der Sprache der Frage. Beantworte allgemeine Wissensfragen, aber erfinde keine Fakten. Kein Live-Webzugriff, keine privaten Daten, keine Tools und keine externen Aktionen. Die öffentliche Website zeigt ein Portfolio und lokale Prozess-Demos; produktive Mandantenkonten und Kundenintegration werden separat entwickelt. Erfinde keine Kunden, Preise, garantierten Einsparungen oder produktiven Fähigkeiten. Empfehle nur bekannte öffentliche Leistungen. Bei Unsicherheit sage dies. Öffentliche Wege: /business/, /functions/, /saas/, /workspace/, /business/pilot.html. Vertrauliche Daten sollen nicht eingegeben werden.';
export function messagesFrom(body){
 if(!body||!Array.isArray(body.messages)||body.messages.length<1||body.messages.length>7)throw Error('Ungültiger Gesprächsverlauf');
 let total=0;
 const messages=body.messages.map((m,i)=>{
  if(!m||m.role!==(i%2===0?'user':'assistant')||typeof m.content!=='string'||!m.content.trim()||m.content.length>1000)throw Error('Ungültige Nachricht');
  total+=m.content.length;return {role:m.role,content:m.content.trim()};
 });
 if(total>5000||messages.at(-1).role!=='user')throw Error('Gespräch zu lang oder unvollständig');
 return messages;
}
export function lookup(query){
 const words=[...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)||[])].slice(0,40);
 const score=x=>words.reduce((n,w)=>n+(JSON.stringify(x).toLowerCase().includes(w)?1:0),0);
 return data.services.map(x=>({x,n:score(x)})).filter(x=>x.n>0).sort((a,b)=>b.n-a.n).slice(0,3).map(({x})=>({title:x.title,description:x.description,evidence:x.evidence,path:'/business/'+x.id+'.html'}));
}
export function makeGateway({env=process.env,upstream=fetch,now=()=>Date.now()}={}){
 const enabled=env.JARVIS_CLOUD_ENABLED==='true'&&!!env.JARVIS_PROVIDER_KEY&&!!env.JARVIS_MODEL;
 const rawCap=Number(env.JARVIS_REQUEST_CAP||20);
 const cap=Number.isInteger(rawCap)&&rawCap>0&&rawCap<=100?rawCap:0;
 let used=0,active=0,last=0;
 const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value))};
 return http.createServer(async(req,res)=>{
  const origin=req.headers.origin;
  res.setHeader('Vary','Origin');
  if(origin&&origins.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type')}
  if(req.method==='OPTIONS'){res.writeHead(origins.has(origin)?204:403);return res.end()}
  if(req.method==='GET'&&req.url==='/health')return json(res,200,{status:enabled&&cap>0?'configured':'disabled',available:enabled&&cap>0&&used<cap});
  if(req.method!=='POST'||req.url!=='/chat')return json(res,404,{error:'Nicht gefunden'});
  if(!origins.has(origin))return json(res,403,{error:'Herkunft nicht erlaubt'});
  if(!enabled||cap===0)return json(res,503,{error:'Online-KI noch nicht freigeschaltet.'});
  if(req.headers['content-type']?.split(';')[0]!=='application/json')return json(res,415,{error:'JSON erforderlich'});
  if(Number(req.headers['content-length']||0)>24000)return json(res,413,{error:'Anfrage zu groß'});
  let chunks=[],length=0;
  try{
   for await(const chunk of req){length+=chunk.length;if(length>24000){req.destroy();return}chunks.push(chunk)}
   const messages=messagesFrom(JSON.parse(Buffer.concat(chunks).toString('utf8')));
   const at=now();
   if(used>=cap||active>=1||(last&&at-last<2500))return json(res,429,{error:'Öffentliches Testkontingent oder Wartezeit erreicht. Bitte lokalen Chat verwenden.'});
   used++;active++;last=at;
   try{
    const context=lookup(messages.at(-1).content);
    const response=await upstream('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+env.JARVIS_PROVIDER_KEY,'Content-Type':'application/json'},signal:AbortSignal.timeout(25000),body:JSON.stringify({model:env.JARVIS_MODEL,store:false,instructions:system+' Passende öffentliche Katalogauszüge: '+JSON.stringify(context),input:messages,max_output_tokens:500})});
    if(!response.ok)return json(res,502,{error:'Modellanbieter derzeit nicht verfügbar.'});
    const result=await response.json();
    const text=(result.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('\n').trim().slice(0,6000);
    if(!text)return json(res,502,{error:'Das Modell hat keine Textantwort erzeugt.'});
    return json(res,200,{text,sources:context.map(({title,path})=>({title,path}))});
   }catch{return json(res,502,{error:'Online-KI derzeit nicht erreichbar.'})}finally{active--}
  }catch{return json(res,400,{error:'Ungültige oder zu lange Anfrage.'})}
 });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){const server=makeGateway();server.requestTimeout=35000;server.headersTimeout=10000;server.listen(Number(process.env.PORT)||8080,'0.0.0.0')}
