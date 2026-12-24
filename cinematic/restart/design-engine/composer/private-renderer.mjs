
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
 try{rendered=renderPremiumProspect(facts,engine.registry,engine.templates)}catch{fail('RENDER_COMPOSER_FAILED')}
 if(rendered.designSource.template!==selected.id||rendered.designSource.commit!==selected.commit||rendered.designSource.repo!==selected.origin||rendered.designSource.license!==selected.license||rendered.published!==false||rendered.offer.externalActions!==false)fail('RENDER_PROVENANCE_MISMATCH');
 const html=retainLicense(offline(rendered.html),selected),metrics=inspectHtml(html),contentHash=sha256(html);
 const receiptBase={status:'rendered_private',renderVersion:1,browserQa:'not_run',storage:'none',publicationRequiresReview:true,published:false,externalActions:false,contentHash,bytes:metrics.bytes,runtimeScripts:metrics.runtimeScripts,designSourceVersion:selected.commit,registryReviewCommit:REGISTRY_REVIEW_COMMIT,registryManifestSha256:REGISTRY_MANIFEST_SHA256,scope:{...scope},declaredFactsOnly:true,nativeScenes:[...rendered.premium.nativeScenes],spatial:rendered.premium.spatial,motionReducedFallback:rendered.premium.reducedMotion};
 // Receipt binds exact content to this independently authenticated request scope.
 // It is an integrity digest, not a signature, approval, storage record or QA attestation.
 const receipt={...receiptBase,receiptHash:sha256(JSON.stringify({schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,receipt:receiptBase}))};
 return {schemaVersion:PRIVATE_RENDER_SCHEMA,context:scope,design:selected,contentHash,html,receipt};
}
