
/**
 * Private, synchronous Studio renderer adapter. No route, storage, network,
 * credentials, browser QA, publish, message, payment, logging or authorization service.
 *
 * The authenticated caller MUST build trustedScope from server-side tenant/owner,
 * mission, step and request binding; NEVER copy untrusted request.context into it.
 * This module enforces equality, not authentication. Caller must persist bytes
 * in tenant-scoped storage, then record artifact_id/version_id/content hash and
 * independently verified browser QA before publication; receipt is NOT that proof.
 */
import {createHash} from 'node:crypto';
import {loadEngine} from './compose.mjs';
import {normalizeProspect,prospectDesignRegistry,renderPremiumProspect} from './prospect-brief.mjs';
import {renderOwnerCommerceStudy} from './commerce-prospect.mjs';

export const PRIVATE_RENDER_SCHEMA=1;
export const REGISTRY_REVIEW_COMMIT='51c2e885a697e3e7839011328b92d527c852e18c';
export const REGISTRY_MANIFEST_SHA256='033d8d2c4e1929e493c3ab9143524425f5f6dff0c22dd0e7b1962cd646bcb95d';
const MAX_HTML_BYTES=2*1024*1024;
const contextKeys=['tenantKind','tenantId','ownerId','requestId','missionId','stepIndex'];
const designKeys=['id','registryVersion','commit','kind','origin','license','registryReviewCommit'];
const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const opaque=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value);
export const sha256=value=>createHash('sha256').update(value,'utf8').digest('hex');
const fail=code=>{throw new Error(code)};
const context=(value)=>{
 if(!exact(value,contextKeys)||!contextKeys.filter(k=>k!=='stepIndex'&&k!=='tenantKind').every(k=>opaque(value[k]))||!['owner','customer'].includes(value.tenantKind)||(value.tenantKind==='owner'&&value.tenantId!==value.ownerId)||!Number.isSafeInteger(value.stepIndex)||value.stepIndex<0||value.stepIndex>10000)fail('RENDER_CONTEXT_INVALID');
 return Object.fromEntries(contextKeys.map(k=>[k,value[k]]));
};
const design=(value,manifest)=>{
 if(!exact(value,designKeys)||value.registryVersion!==manifest.schemaVersion||value.registryReviewCommit!==REGISTRY_REVIEW_COMMIT)fail('RENDER_REGISTRY_MISMATCH');
 const item=manifest.templates.find(t=>t.id===value.id);
 if(!item||value.commit!==item.source.commit||value.kind!==item.kind||value.origin!==item.source.repo||value.license!==item.source.license||value.license!=='MIT')fail('RENDER_DESIGN_MISMATCH');
 return Object.fromEntries(designKeys.map(k=>[k,value[k]]));
};

// Exact MIT notice from all twelve pinned vendor/template LICENSE files (blob f88bd5f31f9c756b28d741478845dd7d189c1efe).
// The independent portable HTML file must retain the full notice, not only a copyright label.
const NATIVE_TEMPLATE_MIT_NOTICE = "MIT License\n\nCopyright (c) 2026 8B (https://8b.com)\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n";
function retainLicense(html,selected){
 if(selected.kind==='native-8b'&&!html.includes(NATIVE_TEMPLATE_MIT_NOTICE)){
  if(!/^<!doctype html>/i.test(html))fail('RENDER_LICENSE_INVALID');
  return html.replace(/^<!doctype html>/i,m=>m+'<!--\n'+NATIVE_TEMPLATE_MIT_NOTICE+'-->');
 }
 return html;
}

/** Offline-safe, executable preview only. Keep pinned scene CSS and runtime. */
function offline(html){
 return html.replace(/<link rel="preload"[^>]*as="font"[^>]*>/g,'')
  .replace(/@font-face\s*\{[^}]*\}/g,'')
  .replace("font-src https://maschine-os-portfolio-preview.onrender.com data:","font-src 'none'");
}
function inspectHtml(html){
 if(typeof html!=='string'||Buffer.byteLength(html,'utf8')>MAX_HTML_BYTES)fail('RENDER_SIZE_INVALID');
 const policies=[...html.matchAll(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/gi)];
 if(policies.length!==1)fail('RENDER_POLICY_INVALID');
 const csp=policies[0][1];
 for(const d of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'"])if(!csp.split(';').map(x=>x.trim()).includes(d))fail('RENDER_POLICY_INVALID');
 const scriptPolicy=csp.split(';').map(x=>x.trim()).find(x=>x.startsWith('script-src '));
 if(!scriptPolicy||!/^(?:script-src)(?: 'sha256-[A-Za-z0-9+/]{43}=')+$/.test(scriptPolicy))fail('RENDER_POLICY_INVALID');
 const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
 if(!scripts.length||scripts.length>2||scripts.some(m=>/\bsrc\s*=/i.test(m[1])||!scriptPolicy.includes("'sha256-"+createHash('sha256').update(m[2]).digest('base64')+"'")))fail('RENDER_RUNTIME_INVALID');
 const markup=html.replace(/<script\b[\s\S]*?<\/script>/gi,'').replace(/<style\b[\s\S]*?<\/style>/gi,'').replace(/<!--[\s\S]*?-->/g,'');
 if(/<(?:form|iframe|object|embed|base|video|audio|source)\b/i.test(markup)||/<a\b[^>]*\bhref="(?!#)/i.test(markup)||/<[^>]*\s(?:on[a-z]+|srcset|action|formaction)\s*=/i.test(markup))fail('RENDER_EXTERNAL_ACTION');
 for(const m of markup.matchAll(/<[^>]*\s(?:src|href)="([^"]*)"/gi))if(!m[1].startsWith('#')&&!m[1].startsWith('data:image/svg+xml,'))fail('RENDER_EXTERNAL_RESOURCE');
 if(html.includes('/design-engine/fonts/'))fail('RENDER_EXTERNAL_RESOURCE');
 return {bytes:Buffer.byteLength(html,'utf8'),runtimeScripts:scripts.length};
}

/** Server-only adapter, no API endpoint. trustedScope is independently authenticated. */
export function renderPrivateStudio(request,trustedScope,engine){
 if(!exact(request,['schemaVersion','context','design','brief'])||request.schemaVersion!==PRIVATE_RENDER_SCHEMA)fail('RENDER_REQUEST_INVALID');
 const inputContext=context(request.context),scope=context(trustedScope);
 if(contextKeys.some(k=>inputContext[k]!==scope[k]))fail('RENDER_SCOPE_MISMATCH');
 engine??=loadEngine();
 const manifest=prospectDesignRegistry(engine.registry);
 if(sha256(JSON.stringify(manifest))!==REGISTRY_MANIFEST_SHA256)fail('RENDER_REGISTRY_MISMATCH');
 const selected=design(request.design,manifest);
 let facts;
 try{facts=normalizeProspect(request.brief)}catch{fail('RENDER_BRIEF_INVALID')}
 if(facts.template!==selected.id)fail('RENDER_TEMPLATE_MISMATCH');
 let rendered;
 try{rendered=renderPremiumProspect(facts,engine.registry,engine.templates,undefined,false)}catch{fail('RENDER_COMPOSER_FAILED')}
 if(rendered.designSource.template!==selected.id||rendered.designSource.commit!==selected.commit||rendered.designSource.repo!==selected.origin||rendered.designSource.license!==selected.license||rendered.published!==false||rendered.offer.externalActions!==false)fail('RENDER_PROVENANCE_MISMATCH');
 const html=retainLicense(offline(rendered.html),selected),metrics=inspectHtml(html),contentHash=sha256(html);
 const receiptBase={status:'rendered_private',renderVersion:1,browserQa:'not_run',storage:'none',publicationRequiresReview:true,published:false,externalActions:false,contentHash,bytes:metrics.bytes,runtimeScripts:metrics.runtimeScripts,designSourceVersion:selected.commit,registryReviewCommit:REGISTRY_REVIEW_COMMIT,registryManifestSha256:REGISTRY_MANIFEST_SHA256,scope:{...scope},declaredFactsOnly:true,nativeScenes:[...rendered.premium.nativeScenes],spatial:rendered.premium.spatial,motionReducedFallback:rendered.premium.reducedMotion};
 // Receipt binds exact content to this independently authenticated request scope.
 // It is an integrity digest, not a signature, approval, storage record or QA attestation.
 const receipt={...receiptBase,receiptHash:sha256(JSON.stringify({schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,receipt:receiptBase}))};
 return {schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,contentHash,html,receipt};
}

const canon=v=>{
 if(v===null||typeof v==='string'||typeof v==='boolean')return JSON.stringify(v);
 if(typeof v==='number'&&Number.isFinite(v))return JSON.stringify(v);
 if(Array.isArray(v))return '['+v.map(canon).join(',')+']';
 if(plain(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}';
 fail('OWNER_BRIEF_HASH_INVALID');
};
const HASH_TAG=/^sha256:[0-9a-f]{64}$/;
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const bounded=(x,n,empty=false)=>typeof x==='string'&&(empty||x.trim().length>0)&&x.length<=n&&!/[<>\u0000-\u0008\u000b-\u001f\u007f]/.test(x);
function exactOwnerContent(content,scope,expectedHash){
 if(!exact(content,['schemaVersion','mode','scope','sources','name','headline','description','benefits','targetAudience','proposedPrice','currency','factsLabel','reviewRequired','claimsVerified','published','externalActions','briefHash'])||
    content.schemaVersion!==1||content.mode!=='owner-draft'||content.briefHash!==expectedHash||!HASH_TAG.test(content.briefHash)||
    content.reviewRequired!==true||content.claimsVerified!==false||content.published!==false||content.externalActions!==false||
    !exact(content.scope,['ownerId','missionId','stepIndex'])||content.scope.ownerId!==scope.ownerId||!uuid.test(scope.ownerId)||content.scope.missionId!==scope.missionId||content.scope.stepIndex!==scope.stepIndex||
    !bounded(content.name,80)||!bounded(content.headline,90)||!bounded(content.description,800)||!Array.isArray(content.benefits)||content.benefits.length>4||!content.benefits.every(x=>bounded(x,100))||
    (content.targetAudience!==null&&!bounded(content.targetAudience,200))||!['EUR','USD','GBP','CHF','TRY'].includes(content.currency)||
    (content.proposedPrice!==null&&(!Number.isFinite(content.proposedPrice)||content.proposedPrice<=0||content.proposedPrice>1_000_000))||
    content.factsLabel!=='Inhalte aus intern bestätigten Entwürfen; noch keine veröffentlichten Verkaufsangaben.'||
    !exact(content.sources,['product','landing','funnel']))fail('OWNER_BRIEF_INVALID');
 const refs=[content.sources.product,content.sources.landing,content.sources.funnel];
 const capabilities=['product.offer_draft.generate','landing_page.draft.generate','funnel.draft.generate'];
 for(let i=0;i<3;i++){
  const r=refs[i];
  if(!exact(r,['step_index','capability_id','artifact_id','version_id','version','content_hash','envelope_hash'])||
    r.step_index!==scope.stepIndex-3+i||r.capability_id!==capabilities[i]||!uuid.test(r.artifact_id)||!uuid.test(r.version_id)||!Number.isSafeInteger(r.version)||r.version<1||
    !HASH_TAG.test(r.content_hash)||!HASH_TAG.test(r.envelope_hash))fail('OWNER_BRIEF_SOURCE_MISMATCH');
 }
 if(new Set(refs.map(x=>x.version_id)).size!==3||new Set(refs.map(x=>x.artifact_id)).size!==3)fail('OWNER_BRIEF_SOURCE_MISMATCH');
 const {briefHash,...data}=content;
 if('sha256:'+sha256(canon(data))!==briefHash)fail('OWNER_BRIEF_HASH_INVALID');
 return content;
}
/** Dedicated private owner-product pilot, server-only. Caller authenticates the scope and
 * the loader must independently read and verify the current immutable draft versions.
 * Request contains ONLY expected identity; never raw client content, credentials, or URL.
 * Rendering is not approval, storage, browser QA, a Shop item, or a publication. */
export async function renderPrivateOwnerStudio(request,trustedScope,loadVerifiedOwnerContent,engine){
 if(!exact(request,['schemaVersion','context','design','briefHash'])||request.schemaVersion!==PRIVATE_RENDER_SCHEMA||!HASH_TAG.test(request.briefHash)||typeof loadVerifiedOwnerContent!=='function')fail('OWNER_RENDER_REQUEST_INVALID');
 const asked=context(request.context),scope=context(trustedScope);
 if(scope.tenantKind!=='owner'||contextKeys.some(k=>asked[k]!==scope[k]))fail('RENDER_SCOPE_MISMATCH');
 engine??=loadEngine();
 const manifest=prospectDesignRegistry(engine.registry);
 if(sha256(JSON.stringify(manifest))!==REGISTRY_MANIFEST_SHA256)fail('RENDER_REGISTRY_MISMATCH');
 const selected=design(request.design,manifest);
 if(selected.id!=='isle-thorne'||selected.kind!=='mit-static-adapter')fail('OWNER_RENDER_DESIGN_NOT_READY');
 // Trusted loader performs its own authority/version proof; the expected hash is not permission.
 const loaded=await loadVerifiedOwnerContent(scope);
 const content=exactOwnerContent(loaded,scope,request.briefHash);
 const rendered=renderOwnerCommerceStudy(content);
 if(rendered.designSource.template!==selected.id||rendered.designSource.commit!==selected.commit||rendered.published!==false||rendered.externalActions!==false)fail('RENDER_PROVENANCE_MISMATCH');
 const html=retainLicense(offline(rendered.html),selected),metrics=inspectHtml(html),contentHash=sha256(html);
 const receiptBase={status:'rendered_private',renderVersion:1,browserQa:'not_run',storage:'none',publicationRequiresReview:true,published:false,externalActions:false,contentHash,bytes:metrics.bytes,runtimeScripts:metrics.runtimeScripts,designSourceVersion:selected.commit,registryReviewCommit:REGISTRY_REVIEW_COMMIT,registryManifestSha256:REGISTRY_MANIFEST_SHA256,scope:{...scope},declaredFactsOnly:true,nativeScenes:[...rendered.premium.nativeScenes],spatial:rendered.premium.spatial,motionReducedFallback:rendered.premium.reducedMotion};
 const receipt={...receiptBase,receiptHash:sha256(JSON.stringify({schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,receipt:receiptBase}))};
 return {schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,contentHash,html,receipt};
}

/** A prospect is an owner-private presentation, NOT customer-tenant access or permission to contact the company.
 * The loader must provide a previously verified immutable, conversation-bound consent profile. Never load a URL here. */
function exactProspectSource(content,scope,conversationId,expectedHash,selected){
 if(!exact(content,['schema','owner','conversation','ref','brief','source_page_hashes','authority','published','externalActions','sourceBriefHash'])||
  content.schema!=='mos-private-customer-studio-source-v1'||scope.tenantKind!=='owner'||!uuid.test(scope.ownerId)||content.owner!==scope.ownerId||!uuid.test(conversationId)||content.conversation!==conversationId||content.authority!=='DRAFT_ONLY'||content.published!==false||content.externalActions!==false||content.sourceBriefHash!==expectedHash||!HASH_TAG.test(content.sourceBriefHash))fail('PROSPECT_SOURCE_INVALID');
 const r=content.ref;if(!exact(r,['artifact_id','version_id','version','content_hash','envelope_hash'])||!uuid.test(r.artifact_id)||!uuid.test(r.version_id)||r.version!==1||!HASH_TAG.test(r.content_hash)||!HASH_TAG.test(r.envelope_hash))fail('PROSPECT_SOURCE_VERSION_INVALID');
 let brief;try{brief=normalizeProspect(content.brief)}catch{fail('PROSPECT_SOURCE_BRIEF_INVALID')}
 if(brief.mode!=='public-source'||brief.template!==selected.id)fail('PROSPECT_SOURCE_BRIEF_INVALID');
 const urls=content.source_page_hashes;
 if(!Array.isArray(urls)||urls.length<1||urls.length>2||urls.some(s=>!exact(s,['url','sha256'])||typeof s.url!=='string'||s.url.length>240||typeof s.sha256!=='string'||!/^[a-f0-9]{64}$/.test(s.sha256)))fail('PROSPECT_SOURCE_PAGES_INVALID');
 const host=new URL(brief.officialUrl).hostname.replace(/^www\./i,'');
 for(const row of urls){let u;try{u=new URL(row.url)}catch{fail('PROSPECT_SOURCE_PAGES_INVALID')};if(u.protocol!=='https:'||u.username||u.password||u.port||u.search||u.hash||u.hostname.replace(/^www\./i,'')!==host||u.href!==row.url)fail('PROSPECT_SOURCE_PAGES_INVALID')}
 if(new Set(urls.map(x=>x.url)).size!==urls.length||!urls.some(x=>x.url===brief.officialUrl)||brief.services.some(service=>!urls.some(x=>x.url===service.sourceUrl)))fail('PROSPECT_SOURCE_PAGES_INVALID');
 const {sourceBriefHash,...data}=content;if('sha256:'+sha256(canon(data))!==sourceBriefHash)fail('PROSPECT_SOURCE_HASH_INVALID');
 return brief;
}
/** Server-only bound public-source renderer. The separately authenticated conversation is never taken from request JSON. */
export async function renderPrivateSourcedProspect(request,trustedScope,trustedConversationId,loadVerifiedSource,engine){
 if(!exact(request,['schemaVersion','context','design','sourceBriefHash'])||request.schemaVersion!==PRIVATE_RENDER_SCHEMA||!HASH_TAG.test(request.sourceBriefHash)||typeof loadVerifiedSource!=='function')fail('PROSPECT_RENDER_REQUEST_INVALID');
 const asked=context(request.context),scope=context(trustedScope);
 if(scope.tenantKind!=='owner'||!uuid.test(trustedConversationId)||contextKeys.some(k=>asked[k]!==scope[k]))fail('RENDER_SCOPE_MISMATCH');
 engine??=loadEngine();const manifest=prospectDesignRegistry(engine.registry);if(sha256(JSON.stringify(manifest))!==REGISTRY_MANIFEST_SHA256)fail('RENDER_REGISTRY_MISMATCH');const selected=design(request.design,manifest);
 const source=await loadVerifiedSource(structuredClone(scope),trustedConversationId),brief=exactProspectSource(source,scope,trustedConversationId,request.sourceBriefHash,selected);
 const prior=renderPrivateStudio({schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,brief},scope,engine);
 if(prior.html.includes('mos-prospect-source-brief-hash')||!prior.html.includes('<head>'))fail('PROSPECT_RENDER_BINDING_INVALID');
 // Publicly sourced names and services can be much longer than the original sample copy.
 // Let grid tracks shrink and text wrap instead of masking horizontally clipped content.
 const responsive=selected.id==='undertone'?'<style data-mos-sourced-responsive>#opening .opening__statement,#opening .opening__body,#opening .opening__tone,#shades .shades__head>*,#shades .shades__strip,#shades .shades__name,#shades .shades__meta{min-width:0;overflow-wrap:anywhere}#opening .opening__actions{min-width:0;max-width:100%}#opening .opening__actions a{max-width:100%;text-align:center;overflow-wrap:anywhere}#shades .shades__row{min-width:0;grid-template-columns:repeat(6,minmax(0,1fr))}@media(max-width:899px){#opening .opening__screen--2,#shades .shades__head{grid-template-columns:minmax(0,1fr)}#shades .shades__row{grid-template-columns:repeat(3,minmax(0,1fr))}#shades .shades__strip{grid-template-columns:minmax(0,1fr)}#shades .shades__name{max-width:100%}}</style>':'';
 const html=prior.html.replace('<head>',`<head><meta name="mos-prospect-source-brief-hash" content="${request.sourceBriefHash}">`).replace('</head>',responsive+'</head>'),metrics=inspectHtml(html),contentHash=sha256(html);
 const {receiptHash:oldHash,...oldReceipt}=prior.receipt;void oldHash;
 const receiptBase={...oldReceipt,contentHash,bytes:metrics.bytes,runtimeScripts:metrics.runtimeScripts};
 const receipt={...receiptBase,receiptHash:sha256(JSON.stringify({schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,receipt:receiptBase}))};
 return {schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,contentHash,html,receipt};
}
