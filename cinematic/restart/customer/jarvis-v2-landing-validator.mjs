// Server-only strict customer subset of Core customer-jarvis-landing.ts and
// landing-page-draft-contract.ts (Phase 71). No owner data, network, mutation,
// model or publication. Reject rather than silently accepting changed facts.
// The second input must come from the persisted, independently authorized V2
// approval. If Core guards a customer claim, ask for a clean approval instead
// of inventing or reconciling altered copy here.
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>object(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[<>\x00-\x1f]/.test(x);
const list=(x,min,max)=>Array.isArray(x)&&x.length>=min&&x.length<=max&&x.every(t=>text(t,180));
const bounds={topic:90,audience:120,problem:700,solution:900,offer:600};
const inputFields=[...Object.keys(bounds),'benefits','steps','pageGoal','businessType'];
const sources={hero:'jarvis_template',problem:'operator',solution:'operator',benefits:'operator',how_it_works:'operator',social_proof:'operator',faq:'operator',offer_text:'operator',cta:'jarvis_template',trust_facts:'operator',seo:'jarvis_template'};
const ctas={lead:'Kostenlos anfragen',waitlist:'Auf die Warteliste',booking:'Termin buchen'};
// Mirrors the Core's claim categories conservatively: no claim transformation
// or free-form claim tail is accepted into this customer-only review result.
const W=s=>new RegExp(`(?<![\\p{L}\\p{N}])(?:${s})(?![\\p{L}\\p{N}])`,'iu');
const L='[\\p{L}]*';
const prohibited=[
 W(`(?:100\\s?%\\s*)?garantiert${L}|guaranteed`),W('#\\s?1|nr\\.?\\s?1|nummer\\s+eins|number\\s+one'),
 W('(?:das\\s+)?beste[nrs]?\\s+(?:der\\s+welt|auf\\s+dem\\s+markt)|best\\s+in\\s+the\\s+world'),
 W('heilt|heilen|gegen\\s+krebs|klinisch\\s+(?:bewiesen|getestet)|cures?|clinically\\s+proven'),
 W(`umweltfreundlich${L}|klimaneutral${L}|co2[- ]?neutral${L}|nachhaltig${L}|ökologisch${L}|öko|eco[- ]?friendly|carbon[- ]neutral|climate[- ]neutral|green\\s+product`),
 W('nur\\s+(?:noch\\s+)?heute|nur\\s+noch\\s+\\d+(?:\\s*(?:stück|stk\\.?))?|letzte\\s+chance|solange\\s+der\\s+vorrat\\s+reicht|only\\s+today|last\\s+chance|limited\\s+time\\s+only'),
 W('(?:die|der|das)?\\s*beste[nrs]?(?:\\s+[\\p{L}-]+){1,2}\\s+(?:der\\s+welt|auf\\s+dem\\s+markt|aller\\s+zeiten)|weltbeste[nrs]?|unschlagbar\\p{L}*'),
 W('tausende\\s+zufriedene[nr]?\\s+kund\\p{L}*|\\d[\\d.]*\\s*(?:\\+\\s*)?zufriedene[nr]?\\s+kund\\p{L}*|5[- ]?sterne[- ]?bewert\\p{L}*')
];
const words=s=>s?s.trim().split(/\s+/).filter(Boolean).length:0;
// Compare by expected shape; array order matters, object key order does not.
// Traversal is bounded by the fixed expected tree, not attacker nesting.
function same(expected,actual){
 if(Array.isArray(expected))return Array.isArray(actual)&&actual.length===expected.length&&expected.every((v,i)=>same(v,actual[i]));
 if(object(expected))return exact(actual,Object.keys(expected))&&Object.entries(expected).every(([k,v])=>same(v,actual[k]));
 return expected===actual;
}
function expectedPayload(i){
 if(!exact(i,inputFields)||Object.entries(bounds).some(([k,max])=>!text(i[k],max))||
    !list(i.benefits,3,5)||!list(i.steps,2,5)||!Object.hasOwn(ctas,i.pageGoal)||!['b2b','b2c'].includes(i.businessType))return null;
 const inputs=[...Object.keys(bounds).map(k=>i[k]),...i.benefits,...i.steps];
 if(inputs.some(t=>prohibited.some(re=>re.test(t))))return null;
 const topic=i.topic.trim(),audience=i.audience.trim(),solution=i.solution.trim();
 const p={
  payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',topic_title:topic,page_goal:i.pageGoal,business_type:i.businessType,target_audience:audience,offer_ref:null,
  hero:{headline:topic,subheadline:('Für '+audience+': '+solution).slice(0,220).trim(),visual_brief:null},
  problem:i.problem.trim(),solution,benefits:i.benefits.map(s=>s.trim()),how_it_works:i.steps.map(s=>s.trim()),social_proof:[],faq:[],offer_text:i.offer.trim(),
  cta:{label:ctas[i.pageGoal],note:null},trust_facts:[],seo:{title:topic.slice(0,60).trim(),meta_description:null},legal:{imprint_url:null,privacy_url:null,withdrawal_url:null,order_on_page:false},
  section_sources:sources,claims_verified:false,contains_ai_generated_content:false,
 };
 const checks={headline_clear:words(p.hero.headline)>=3&&words(p.hero.headline)<=12,subheadline_present:p.hero.subheadline!==p.hero.headline&&words(p.hero.subheadline)>=5,
  one_clear_cta:true,benefits_3_to_5:true,faq_objections:false,real_social_proof:false,offer_visible:true,visual_brief:false,seo_ready:false,legal_complete:false,claims_verified:false};
 const weights={headline_clear:15,subheadline_present:5,one_clear_cta:10,benefits_3_to_5:10,faq_objections:10,real_social_proof:10,offer_visible:10,visual_brief:5,seo_ready:5,legal_complete:15,claims_verified:5};
 const next={headline_clear:'Kürz die Überschrift auf 3–12 Wörter mit dem Hauptnutzen.',subheadline_present:'Ergänze eine Unterzeile: für wen, welches Problem, welches Ergebnis.',
  faq_objections:'Beantworte die 3 häufigsten Einwände in den FAQ (Preis, Aufwand, Vertrauen).',real_social_proof:'Füge eine echte Kundenstimme hinzu – nur mit Einwilligung, niemals erfunden.',
  visual_brief:'Beschreib das Titelbild (was soll man sehen?).',seo_ready:'Ergänze SEO-Titel (≤ 60) und Meta-Beschreibung (≤ 155 Zeichen).',legal_complete:'Trag Impressum- und Datenschutz-Link ein.',claims_verified:'Prüf alle Aussagen und bestätige „Aussagen geprüft“.'
 };
 const quality={score:Object.entries(checks).reduce((n,[k,v])=>n+(v?weights[k]:0),0),checks,next_steps:Object.entries(checks).filter(([,v])=>!v).map(([k])=>next[k])};
 const warnings=['Nur ein Entwurf – nichts wird veröffentlicht, gehostet oder mit einer Domain verbunden.','Impressum fehlt: Jede geschäftliche Seite braucht ein Impressum, höchstens zwei Klicks entfernt (§ 5 DDG).','Datenschutzerklärung fehlt: eigener Link nötig (Art. 13 DSGVO).','Aussagen noch nicht geprüft.'];
 const word_count=[p.hero.headline,p.hero.subheadline,p.problem,p.solution,p.offer_text,p.cta.label,...p.benefits,...p.how_it_works].reduce((n,s)=>n+words(s),0);
 return {...p,quality,warnings,word_count};
}
export function validateCustomerLandingDraft(payload,approvedInput){
 try{const expected=expectedPayload(approvedInput);return !!expected&&same(expected,payload)}catch{return false}
}
