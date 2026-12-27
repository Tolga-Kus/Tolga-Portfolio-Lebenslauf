// Test-only deterministic example derived from the Customer Core landing contract.
// No provider, customer data or runtime authority. Not shipped to the browser.
export const pilotInput=Object.freeze({
 topic:'Digitale Wareneingangsprüfung im Lager',audience:'Lagerteams im Mittelstand',
 problem:'Papierprotokolle sind schwer auffindbar.',solution:'Digitale Checklisten bündeln Prüfstatus und Abweichungen.',
 offer:'Fiktiver Pilot für die digitale Erfassung.',
 benefits:['Einheitliche Prüfcheckliste','Nachvollziehbare Abweichungen','Übersicht über offene Prüffälle'],
 steps:['Prüffall anlegen','Checkliste abarbeiten','Ergebnis dokumentieren'],pageGoal:'lead',businessType:'b2b'
});
export function pilotPayload(){
 return {
 payload_type:'landing_page_draft_v1',draft_status:'DRAFT_ONLY',topic_title:pilotInput.topic,page_goal:'lead',business_type:'b2b',target_audience:pilotInput.audience,offer_ref:null,
 hero:{headline:pilotInput.topic,subheadline:'Für Lagerteams im Mittelstand: Digitale Checklisten bündeln Prüfstatus und Abweichungen.',visual_brief:null},
 problem:pilotInput.problem,solution:pilotInput.solution,benefits:[...pilotInput.benefits],how_it_works:[...pilotInput.steps],social_proof:[],faq:[],offer_text:pilotInput.offer,
 cta:{label:'Kostenlos anfragen',note:null},trust_facts:[],seo:{title:pilotInput.topic,meta_description:null},legal:{imprint_url:null,privacy_url:null,withdrawal_url:null,order_on_page:false},
 section_sources:{hero:'jarvis_template',problem:'operator',solution:'operator',benefits:'operator',how_it_works:'operator',social_proof:'operator',faq:'operator',offer_text:'operator',cta:'jarvis_template',trust_facts:'operator',seo:'jarvis_template'},
 claims_verified:false,contains_ai_generated_content:false,
 quality:{score:50,checks:{headline_clear:true,subheadline_present:true,one_clear_cta:true,benefits_3_to_5:true,faq_objections:false,real_social_proof:false,offer_visible:true,visual_brief:false,seo_ready:false,legal_complete:false,claims_verified:false},next_steps:[
 'Beantworte die 3 häufigsten Einwände in den FAQ (Preis, Aufwand, Vertrauen).','Füge eine echte Kundenstimme hinzu – nur mit Einwilligung, niemals erfunden.','Beschreib das Titelbild (was soll man sehen?).','Ergänze SEO-Titel (≤ 60) und Meta-Beschreibung (≤ 155 Zeichen).','Trag Impressum- und Datenschutz-Link ein.','Prüf alle Aussagen und bestätige „Aussagen geprüft“.']},
 warnings:['Nur ein Entwurf – nichts wird veröffentlicht, gehostet oder mit einer Domain verbunden.','Impressum fehlt: Jede geschäftliche Seite braucht ein Impressum, höchstens zwei Klicks entfernt (§ 5 DDG).','Datenschutzerklärung fehlt: eigener Link nötig (Art. 13 DSGVO).','Aussagen noch nicht geprüft.'],
 word_count:46,
 };
}
