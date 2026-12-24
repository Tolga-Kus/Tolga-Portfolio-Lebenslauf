/** Browser-display only: independently check the bounded content-only Core projection hash.
 * This is not an authenticated source receipt, server renderer, persistence or approval.
 */
import {renderOwnerCommerceStudy} from './commerce-prospect.mjs';
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,k)=>object(x)&&Object.keys(x).length===k.length&&k.every(a=>Object.hasOwn(x,a));
const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n&&!/[<>\u0000-\u0008\u000b-\u001f\u007f]/.test(x);
const pos=n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=1;
const canon=x=>{
 if(x===null||typeof x==='string'||typeof x==='boolean'||typeof x==='number'&&Number.isFinite(x))return JSON.stringify(x);
 if(Array.isArray(x))return '['+x.map(canon).join(',')+']';
 if(object(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canon(x[k])).join(',')+'}';
 throw Error('Ungültiger Produktentwurf');
};
export async function renderOwnerDisplay(raw){
 if(!exact(raw,['schemaVersion','mode','template','name','headline','description','benefits','targetAudience','proposedPrice','currency','factsLabel','sourceVersions','reviewRequired','published','externalActions','presentationHash'])||
  raw.schemaVersion!==1||raw.mode!=='owner-draft-display'||raw.template!=='isle-thorne'||raw.reviewRequired!==true||raw.published!==false||raw.externalActions!==false||
  !text(raw.name,80)||!text(raw.headline,90)||!text(raw.description,800)||!Array.isArray(raw.benefits)||raw.benefits.length>4||!raw.benefits.every(b=>text(b,100))||
  (raw.targetAudience!==null&&!text(raw.targetAudience,200))||!['EUR','USD','GBP','CHF','TRY'].includes(raw.currency)||
  (raw.proposedPrice!==null&&(!Number.isFinite(raw.proposedPrice)||raw.proposedPrice<=0||raw.proposedPrice>1_000_000))||
  raw.factsLabel!=='Inhalte aus intern bestätigten Entwürfen; noch keine veröffentlichten Verkaufsangaben.'||
  !exact(raw.sourceVersions,['product','landing','funnel'])||!Object.values(raw.sourceVersions).every(pos)||typeof raw.presentationHash!=='string'||!/^sha256:[a-f0-9]{64}$/.test(raw.presentationHash))throw Error('Ungültige private Produktvorschau');
 const {presentationHash,...rest}=raw;
 const bytes=new TextEncoder().encode(canon(rest)),digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).map(x=>x.toString(16).padStart(2,'0')).join('');
 if(presentationHash!=='sha256:'+digest)throw Error('Entwurfsinhalt stimmt nicht mit seinem Nachweis überein');
 const result=renderOwnerCommerceStudy({...rest,briefHash:presentationHash,sources:Object.fromEntries(Object.entries(rest.sourceVersions).map(([k,version])=>[k,{version}]))});
 return {html:result.html.replace('mos-owner-brief-hash','mos-owner-display-hash'),published:false,externalActions:false};
}
