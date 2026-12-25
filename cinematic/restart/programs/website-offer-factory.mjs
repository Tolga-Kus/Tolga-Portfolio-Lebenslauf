// Deterministic local brief-to-site-and-proposal factory. No research, AI model,
// external assets, email send, publication, customer claims or pricing authority.
import {cinematicPresets} from './cinematic-scenes.mjs';
import {validateMedia} from './cinematic-media.mjs';
import {generatePage,validatePage,exportProject,exportMediaProject} from './website-builder.mjs';
const bounded=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.length<=max&&!/[\x00-\x1f\x7f<>]/.test(v);
const keys=['brand','sector','audience','service','problem','benefits','price'];
const deny=()=>{throw Error('Briefing prüfen. Keine vertraulichen Angaben oder unbelegten Behauptungen.')};
const trim=(v,max)=>{if(!bounded(v,max))deny();return v.trim()};
// Rights declaration is an operator assertion, never a verified license or release.
function mediaInput(value){
 if(value===null)return null;
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==3||
 !['media','source','rightsDeclared'].every(k=>Object.hasOwn(value,k))||
 value.rightsDeclared!==true)deny();
 const source=trim(value.source,240),media=validateMedia(value.media);
 if(!media)deny();
 return {media,source,rightsDeclared:true};
}
export function createWebsiteProposal(brief,mediaBrief=null){
 const assets=mediaInput(mediaBrief);
 if(!brief||typeof brief!=='object'||Array.isArray(brief)||Object.keys(brief).length!==keys.length||keys.some(k=>!Object.hasOwn(brief,k)))deny();
 const brand=trim(brief.brand,70),audience=trim(brief.audience,100),service=trim(brief.service,90),problem=trim(brief.problem,600);
 const sector=cinematicPresets.find(p=>p.id===brief.sector);if(!sector)deny();
 if(!Array.isArray(brief.benefits)||brief.benefits.length<3||brief.benefits.length>5)deny();
 const benefits=brief.benefits.map(b=>trim(b,180));
 // A price is optional and explicitly supplied by the operator. Never invent one.
 const price=brief.price;if(typeof price!=='string'||price!==''&&!/^[1-9]\d{0,6}(?:[.,]\d{1,2})?$/.test(price))deny();
 const page={brand,audience,headline:service,subheadline:'Für '+audience+'. Lernen Sie unser Angebot kennen.',problem,
  solution:'Entdecken Sie '+service+' und besprechen Sie den passenden Leistungsumfang.',offer:'Leistungsumfang und Konditionen werden individuell vereinbart.',cta:'Angebot entdecken',benefits};
 const variants=[
  {id:'cinematic',label:'Cinematic – '+sector.label,page:{...page,theme:sector.id==='fashion'?'light':'midnight',layout:'cinematic-'+sector.id}},
  {id:'editorial',label:'Editorial – klare Leistungsseite',page:{...page,theme:'light',layout:'service'}},
  {id:'funnel',label:'Funnel – geführter Kundenweg',page:{...page,theme:'forest',layout:'funnel'}}
 ].map(v=>{const p=validatePage(v.page);return {id:v.id,label:v.label,page:p,html:generatePage(p,v.id==='cinematic'&&assets?assets.media:null),project:v.id==='cinematic'&&assets?exportMediaProject(p,assets.media):exportProject(p)}});
 const priceText=price?'Vorgeschlagener Projektpreis: '+price.replace('.',',')+' EUR (Steuern, Umfang und Gültigkeit vor Versand klären).':'Preis: nach Abstimmung des Leistungsumfangs.';
 const subject='Website-Konzept für '+brand;
 const body=['Guten Tag,','','für '+brand+' habe ich drei unveröffentlichte Website-Entwürfe zum Thema „'+service+'“ vorbereitet. Sie richten sich an '+audience+'.','','Ausgangspunkt laut Briefing: '+problem,'','Daran würde ich den Pilot ausrichten (Ziele, deren Nutzen noch zu messen ist):',...benefits.map(b=>'- '+b),'','Diese drei lokal anschaubaren Varianten stehen zur Auswahl:',...variants.map(v=>'- '+v.label),'','Vorgeschlagener Umfang:','- Eine responsive Website auf Basis der gemeinsam ausgewählten Variante.','- Leistungsdarstellung, klarer Kundenweg, Angebotsbereich und eine fachliche Abnahme auf Desktop und Mobil.','- Eigene oder lizenzierte Medien nach Prüfung und Abstimmung.','Noch keine Kontaktanbindung, Veröffentlichung oder Hosting-Beauftragung; rechtliche Inhalte und technische Umsetzung separat abstimmen.','',priceText,'','Gerne zeige ich Ihnen die drei Entwürfe und kläre mit Ihnen, welcher Ablauf zu Ihren Zielen passt.','','Mit freundlichen Grüßen','MASCHINE OS / Tolga Kus'].join('\n');
 return {brand,sector:sector.id,variants,media:assets?{source:assets.source,rightsDeclared:true,reviewRequired:true}:null,offer:{subject,body,reviewRequired:true,sendStatus:'DRAFT_ONLY',notice:'Nur Entwurf. Empfänger, Rechtsgrundlage, Preis, Fakten, Anlagen und Freigabe vor Versand prüfen.'}};
}


 // Portable production handoff, not an execution permit. Always rebuild from the brief.
export function exportProductionPackage(brief,selectedId,mediaBrief=null){
 const result=createWebsiteProposal(brief,mediaBrief);
 if(!result.variants.some(v=>v.id===selectedId))deny();
 return JSON.stringify({schemaVersion:1,kind:'website_offer_draft',status:'DRAFT_ONLY',selectedVariant:selectedId,
  brief:{brand:brief.brand.trim(),sector:brief.sector,audience:brief.audience.trim(),service:brief.service.trim(),problem:brief.problem.trim(),benefits:brief.benefits.map(b=>b.trim()),price:brief.price},
  artifacts:result.variants.map(v=>({id:v.id,label:v.label,html:v.html,project:JSON.parse(v.project)})),
  ...(result.media?{media:result.media}:{}),offer:result.offer,review:{design:'pending',facts:'pending',mediaRights:'pending',browserAcceptance:'pending',commercial:'pending',recipient:'pending'},
  effects:{published:false,sent:false,paymentReceived:false},executionAuthorized:false},null,2);
}
