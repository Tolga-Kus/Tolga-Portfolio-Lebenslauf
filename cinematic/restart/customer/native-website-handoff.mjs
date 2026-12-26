// V128: export only an already authenticated, correlated, review-required native draft.
// No API calls, browser storage, owner data or deployment. Reuse the public builder renderer.
import {validatePage,generatePage,exportProject} from '../programs/website-builder.mjs';
import {isCinematicLayout} from '../programs/cinematic-scenes.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const validId=v=>typeof v==='string'&&uuid.test(v);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const reject=()=>{throw Error('Kein bestätigter oder vollständig kompatibler Webseitenentwurf. Angaben fachlich prüfen.');};
export function prepareNativeWebsite(outcome,{tenantId,orderId,brand,theme='midnight',layout='service'}={}){
 if(!validId(tenantId)||!validId(orderId)||!object(outcome)||outcome.tenantId!==tenantId||outcome.orderId!==orderId||!validId(outcome.approvalId)||!validId(outcome.requestId)||outcome.status!=='draft_ready'||outcome.reviewRequired!==true||outcome.productionReady!==false)reject();
 const p=outcome.payload;
 if(!object(p)||p.payload_type!=='landing_page_draft_v1'||p.draft_status!=='DRAFT_ONLY'||p.offer_ref!==null||p.claims_verified!==false||p.legal?.order_on_page!==false||p.legal?.imprint_url!==null||p.legal?.privacy_url!==null||p.legal?.withdrawal_url!==null)reject();
 if(!['service','product','funnel'].includes(layout)&&!isCinematicLayout(layout))reject();
 // Never silently shorten or substitute business claims. Reject incompatible bounds.
 // The customer supplies the brand explicitly; topic is not assumed to be a legal company name.
 const page=validatePage({brand,headline:p.hero?.headline,subheadline:p.hero?.subheadline,problem:p.problem,solution:p.solution,offer:p.offer_text,cta:p.cta?.label,benefits:p.benefits,theme,layout});
 return {html:generatePage(page),project:exportProject(page),reviewRequired:true,published:false};
}
