import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCustomerLandingDraft} from './jarvis-v2-landing-validator.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
test('exact complete customer-safe Core payload and persisted input validate',()=>{
 const p=pilotPayload();assert.equal(validateCustomerLandingDraft(p,pilotInput),true);
 assert.equal(validateCustomerLandingDraft(Object.fromEntries(Object.entries(p).reverse()),Object.fromEntries(Object.entries(pilotInput).reverse())),true);
});
test('refuse unknown payload fields, owner/sale policies and fabricated claim metadata',()=>{
 for(const patch of [{conversion_goal:{success_metric:'100 Umsätze',kill_criterion:'Stop'}},{ab_variant:{}},{payment:{}},{unknown_field:true},{claims_verified:true},{contains_ai_generated_content:true},{offer_ref:{artifact_id:'foreign'}},{page_goal:'sale'},{social_proof:[{quote:'fake'}]},{faq:[{}]},{trust_facts:['fake']},{legal:{imprint_url:'https://x.invalid',privacy_url:null,withdrawal_url:null,order_on_page:false}},{warnings:[...pilotPayload().warnings,'fake entfernt: „claim“']}]){
  assert.equal(validateCustomerLandingDraft({...pilotPayload(),...patch},pilotInput),false);
 }
});
test('all output facts and fixed template fields bind to exact approved input',()=>{
 for(const patch of [{target_audience:'Anderer Kunde'},{topic_title:'Anderer Kunde'},{problem:'Andere Ursache'},{solution:'Unbelegte Lösung'},{offer_text:'Unfreigegebenes Angebot'},{benefits:['Neue Vorteile']},{how_it_works:['Fremder Schritt']},{business_type:'b2c'},{page_goal:'booking'},{hero:{...pilotPayload().hero,headline:'Abweichender Titel'}},{cta:{label:'Kaufen',note:null}},{seo:{title:'Fremdes Unternehmen',meta_description:null}},{section_sources:{...pilotPayload().section_sources,benefits:'model'}}]){
  assert.equal(validateCustomerLandingDraft({...pilotPayload(),...patch},pilotInput),false);
 }
 assert.equal(validateCustomerLandingDraft(pilotPayload(),{...pilotInput,owner:'foreign'}),false);
 assert.equal(validateCustomerLandingDraft(pilotPayload(),{...pilotInput,topic:'<script>'}),false);
 assert.equal(validateCustomerLandingDraft(pilotPayload(),{...pilotInput,topic:'x'.repeat(91)}),false);
 assert.equal(validateCustomerLandingDraft(pilotPayload(),{...pilotInput,benefits:[]}),false);
 assert.equal(validateCustomerLandingDraft(pilotPayload(),{...pilotInput,audience:undefined}),false);
});
test('quality score, checks, next steps, warnings and word count must be recomputed exactly',()=>{
 const p=pilotPayload();
 for(const patch of [{quality:{...p.quality,score:100}},{quality:{...p.quality,checks:{...p.quality.checks,legal_complete:true}}},{quality:{...p.quality,next_steps:[]}},{word_count:99},{warnings:[]}])assert.equal(validateCustomerLandingDraft({...p,...patch},pilotInput),false);
});
test('only correctly bound booking/waitlist template variants accepted',()=>{
 for(const [pageGoal,label] of [['booking','Termin buchen'],['waitlist','Auf die Warteliste']]){
  const p=pilotPayload();p.page_goal=pageGoal;p.cta.label=label;if(pageGoal==='waitlist')p.word_count+=1;
  assert.equal(validateCustomerLandingDraft(p,{...pilotInput,pageGoal}),true);
  assert.equal(validateCustomerLandingDraft({...p,cta:{label:'Kostenlos anfragen',note:null}},{...pilotInput,pageGoal}),false);
 }
});
