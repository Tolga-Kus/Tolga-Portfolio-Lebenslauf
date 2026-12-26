import {test} from 'node:test';
import assert from 'node:assert/strict';
import {renderPrivateSourcedProspect,renderPrivateStudio,sha256} from './private-renderer.mjs';
import {loadEngine} from './compose.mjs';
import {prospectSource,prospectScope,prospectDesign} from './prospect-source-fixture.mjs';
const request={schemaVersion:1,context:prospectScope,design:prospectDesign,sourceBriefHash:prospectSource.sourceBriefHash},engine=loadEngine();
const canon=v=>Array.isArray(v)?'['+v.map(canon).join(',')+']':v!==null&&typeof v==='object'?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canon(v[k])).join(',')+'}':JSON.stringify(v);
const resign=content=>{const{sourceBriefHash:_,...data}=content;void _;return {...data,sourceBriefHash:'sha256:'+sha256(canon(data))}};
test('exact trusted conversation/profile source hash becomes part of portable HTML and render receipt',async()=>{
 let reads=0;const r=await renderPrivateSourcedProspect(request,prospectScope,prospectSource.conversation,async(scope,conversation)=>{reads++;assert.deepEqual(scope,prospectScope);assert.equal(conversation,prospectSource.conversation);return structuredClone(prospectSource)},engine);assert.equal(reads,1);
 assert.equal(r.html.split('mos-prospect-source-brief-hash').length,2);assert(r.html.includes(prospectSource.sourceBriefHash));assert(r.html.includes('Damenhaarschnitt'));assert(r.html.includes('MIT License'));assert(!r.html.includes(prospectSource.owner));assert(!r.html.includes(prospectSource.conversation));assert(!r.html.includes(prospectSource.ref.artifact_id));assert.equal(r.contentHash,sha256(r.html));const{receiptHash,...receipt}=r.receipt;assert.equal(receiptHash,sha256(JSON.stringify({schemaVersion:1,context:r.context,design:r.design,receipt})));assert.equal(r.receipt.storage,'none');assert.equal(r.receipt.browserQa,'not_run');assert.equal(r.receipt.published,false);
 const generic=renderPrivateStudio({schemaVersion:1,context:prospectScope,design:prospectDesign,brief:prospectSource.brief},prospectScope,engine);assert(!generic.html.includes('mos-prospect-source-brief-hash'));assert.match(r.html,/<style data-mos-sourced-responsive>[^<]*overflow-wrap:anywhere/);assert(!generic.html.includes('data-mos-sourced-responsive'));assert.equal(r.html.replace(`<meta name="mos-prospect-source-brief-hash" content="${prospectSource.sourceBriefHash}">`,'').replace(/<style data-mos-sourced-responsive>[^<]*<\/style>/,''),generic.html);
});
test('fails closed on forged or incomplete profile source, foreign scope/conversation and client content',async()=>{
 const render=(r=request,scope=prospectScope,conv=prospectSource.conversation,data=prospectSource)=>renderPrivateSourcedProspect(r,scope,conv,async()=>data,engine);
 await assert.rejects(()=>render({...request,brief:prospectSource.brief}),/PROSPECT_RENDER_REQUEST_INVALID/);
 await assert.rejects(()=>render(request,{...prospectScope,ownerId:'77777777-7777-4777-8777-777777777777',tenantId:'77777777-7777-4777-8777-777777777777'}),/RENDER_SCOPE_MISMATCH/);
 await assert.rejects(()=>render(request,prospectScope,'77777777-7777-4777-8777-777777777777'),/PROSPECT_SOURCE_INVALID/);
 await assert.rejects(()=>render(request,prospectScope,prospectSource.conversation,{...prospectSource,brief:{...prospectSource.brief,name:'Manipulated'}}),/PROSPECT_SOURCE_HASH_INVALID/);
 for(const source of [resign({...prospectSource,authority:'PUBLISHED'}),resign({...prospectSource,ref:{...prospectSource.ref,version:2}}),resign({...prospectSource,source_page_hashes:prospectSource.source_page_hashes.slice(0,1)}),resign({...prospectSource,source_page_hashes:[...prospectSource.source_page_hashes,{url:'https://evil.example/',sha256:'1'.repeat(64)}]}),resign({...prospectSource,source_page_hashes:[...prospectSource.source_page_hashes.slice(0,1),{url:'https://example.com/leistungen?token=secret',sha256:'1'.repeat(64)}]})])await assert.rejects(()=>render({...request,sourceBriefHash:source.sourceBriefHash},prospectScope,source.conversation,source),/PROSPECT_SOURCE/);
});

test('Sillage preserves seven single-letter animated DESIGN glyphs and an accessible business name',async()=>{
 const selected=engine.registry.templates.find(t=>t.id==='sillage');
 const design={id:selected.id,registryVersion:1,commit:selected.source.commit,kind:'native-8b',origin:selected.source.repo,license:selected.source.license,registryReviewCommit:prospectDesign.registryReviewCommit};
 const source=resign({...prospectSource,brief:{...prospectSource.brief,template:'sillage'}});
 const r=await renderPrivateSourcedProspect({schemaVersion:1,context:prospectScope,design,sourceBriefHash:source.sourceBriefHash},prospectScope,source.conversation,async()=>source,engine);
 const heading=r.html.match(/<h1 class="hero__title">([\s\S]*?)<\/h1>/)?.[1];
 assert(heading,'Sillage native title missing');
 assert.match(heading,/<span class="u-hidden">Muster Studio Nord<\/span>/);
 const glyphs=[...heading.matchAll(/<span class="m-mark__ink" data-glyph="([^"]+)">([^<]+)<\/span>/g)].map(m=>[m[1],m[2]]);
 assert.deepEqual(glyphs,[...'DESIGN·'].map(g=>[g,g]));
 assert.equal(r.receipt.browserQa,'not_run');
 assert.equal(r.receipt.published,false);
});

import {renderPremiumProspect,prospectPackage} from './prospect-brief.mjs';
const {registry,templates}=engine;
const services=['Dachsanierung','Dachabdichtung','Dämmarbeiten','Dachfenster'];
for(const mode of ['synthetic','public-source'])for(const count of [1,2,3,4])test('Ashlar '+mode+' '+count+' services, no placeholder scenes',()=>{
 const url=mode==='synthetic'?'':'https://example.com/';
 const input={mode,template:'ashlar',name:'Muster Handwerk Süd',officialUrl:url,checkedOn:url?'2026-12-24':'',services:services.slice(0,count).map(label=>({label,sourceUrl:url}))};
 const r=renderPremiumProspect(input,registry,templates);
 const scene=r.html.match(/<section id="services"[\s\S]*?<\/section>/)?.[0];
 assert(scene);
 assert.deepEqual([...scene.matchAll(/<h3 class="m-text-7">([^<]+)<\/h3>/g)].map(m=>m[1]),services.slice(0,count));
 assert.equal((scene.match(/<img\b/g)||[]).length,count);
 assert.match(scene,new RegExp('data-8b-fixed="'+count+'"'));
 assert.match(r.html,/<style data-mos-ashlar-service-count>/);
 assert.match(r.html,/id="process"/);
 assert.match(r.html,/data-mos-local-flow/);
 assert.equal(r.published,false);
 assert.equal(r.premium.pinnedRuntime,true);
 assert.match(r.html,/script-src 'sha256-/);
});

const values=['Haarschnitt','Pflege','Styling','Farbberatung'];
for(const mode of ['synthetic','public-source'])for(const count of [1,2,3,4])test('Undertone '+mode+' '+count+' services, exact gallery and cut list',()=>{
 const url=mode==='synthetic'?'':'https://example.com/';
 const input={mode,template:'undertone',name:'Muster Salon West',officialUrl:url,checkedOn:url?'2026-12-24':'',services:values.slice(0,count).map(label=>({label,sourceUrl:url}))};
 const r=renderPremiumProspect(input,registry,templates);
 const gallery=r.html.match(/<section id="shades"[\s\S]*?<\/section>/)?.[0],cut=r.html.match(/<section id="cut"[\s\S]*?<\/section>/)?.[0],opening=r.html.match(/<section id="opening"[\s\S]*?<\/section>/)?.[0];
 assert(gallery&&cut&&opening);
 assert.deepEqual([...gallery.matchAll(/<h3 class="m-text-5 shades__name">([^<]+)<\/h3>/g)].map(m=>m[1]),values.slice(0,count));
 assert.deepEqual([...cut.matchAll(/<h3 class="m-text-5">([^<]+)<\/h3>/g)].map(m=>m[1]),values.slice(0,count));
 assert.deepEqual([...opening.matchAll(/<dd class="m-text">([^<]+)<\/dd>/g)].map(m=>m[1]),values.slice(0,Math.min(2,count)));
 assert.equal((gallery.match(/<img\b/g)||[]).length,count);
 assert.match(gallery,new RegExp('data-8b-fixed="'+count+'"'));
 assert.match(r.html,/<style data-mos-undertone-service-count>/);
 assert.doesNotMatch(gallery+cut+opening,/Weitere Angaben offen/);
 assert.equal(r.premium.pinnedRuntime,true);
 assert.equal(r.published,false);
 assert.match(r.html,/data-mos-local-flow/);
});

const logisticsValues=['Wareneingang prüfen','Rampenplanung','Digitale Schichtübergabe','Retourenprüfung'];
for(const mode of ['synthetic','public-source'])for(const count of [1,3,4])test('Murmur '+mode+' '+count+' explicit services and useful labeled process',()=>{
 const url=mode==='synthetic'?'':'https://example.com/';
 const input={mode,template:'murmur',name:'Muster Logistik Nord',officialUrl:url,checkedOn:url?'2026-12-24':'',services:logisticsValues.slice(0,count).map(label=>({label,sourceUrl:url}))};
 const r=renderPremiumProspect(input,registry,templates);
 const scene=r.html.match(/<section id="noise"[\s\S]*?<\/section>/)?.[0];assert(scene);
 const chips=[...scene.matchAll(/<li class="m-chip(?:-2)?"[^>]*>([^<]+)<\/li>/g)].map(m=>m[1]);
 assert.equal(chips.length,18);assert.equal(new Set(chips).size,18);
 assert.match(scene,/aria-label="Vorgeschlagene Arbeitsschritte – keine Live-Daten"/);
 assert.match(scene,/aria-label="Beispielprozess – keine Live-Daten"/);
 assert.match(scene,/Vorgeschlagener Ablauf/);
 assert.match(scene,/Keine Live-Daten/);
 assert.match(scene,/<a class="m-btn" href="#mos-kontakt">Anfrageablauf ausprobieren<\/a>/);
 assert.match(scene,/<a class="m-link" href="#mos-fakten">Leistungen ansehen<\/a>/);
 const reasons=scene.match(/<ul class="m-text-3 noise__reasons"[^>]*>([\s\S]*?)<\/ul>/)?.[1];
 assert.deepEqual([...reasons.matchAll(/<li>([^<]+)<\/li>/g)].map(m=>m[1]).slice(0,Math.min(3,count)),logisticsValues.slice(0,Math.min(3,count)));
 assert.doesNotMatch(scene,/Signals .*read this week|This week's note|>Details offen<|>Muster<|>Vorschau<|>Projektentwurf</);
 assert.match(r.html,/<style data-mos-murmur-mobile-flow>/);
 assert.equal(r.premium.pinnedRuntime,true);assert.equal(r.published,false);
});

const branchValues=['Leistung A','Leistung B','Leistung C','Leistung D'];
for(const count of [1,2,3,4])test('Footnote exact supplied highlights '+count,()=>{
 const r=renderPremiumProspect({mode:'synthetic',template:'footnote',name:'Muster Podologie Nord',officialUrl:'',checkedOn:'',services:branchValues.slice(0,count).map(label=>({label,sourceUrl:''}))},registry,templates);
 const opening=r.html.match(/<section id="opening"[\s\S]*?<\/section>/)?.[0];assert(opening);
 assert.deepEqual([...opening.matchAll(/<h2 class="m-text-3">([^<]+)<\/h2>/g)].map(m=>m[1]),branchValues.slice(0,Math.min(count,3)));
 assert.doesNotMatch(opening,/Weitere Angaben offen|HCPC|11,000|Seit 2011/);
 assert.match(opening,/<h1[^>]*>Muster Podologie Nord<\/h1>/);
 assert.match(r.html,/<style data-mos-footnote-service-count>/);
 assert.equal(r.premium.pinnedRuntime,true);assert.equal(r.published,false);
});
test('Merge animated lanes are clearly proposed intake steps, not fake facts',()=>{
 const r=renderPremiumProspect({mode:'synthetic',template:'merge',name:'Muster Fahrschule Nord',officialUrl:'',checkedOn:'',services:[{label:'Fahrstunden',sourceUrl:''}]},registry,templates);
 const opening=r.html.match(/<section id="opening"[\s\S]*?<\/section>/)?.[0];assert(opening);
 const rows=[...opening.matchAll(/<h3 class="opening__name m-text-4">([^<]+)<\/h3>/g)].map(m=>m[1]);
 assert.deepEqual(rows,['Leistung auswählen','Anliegen vorbereiten','Rahmen klären','Rückmeldung abstimmen','Nächsten Schritt planen']);
 assert.match(opening,/Vorgeschlagener Anfrageprozess/);
 assert.doesNotMatch(opening,/>Details offen<|>Muster<|>Vorschau<|>Projektentwurf<|\d+–\d+ hours/);
 assert.match(opening,/>Keine Buchung</);
 assert.equal(r.premium.pinnedRuntime,true);assert.equal(r.published,false);
});

test('v1 stored Core archive content hash remains unchanged independently of browser service enhancements',async()=>{
 const r=await renderPrivateSourcedProspect(request,prospectScope,prospectSource.conversation,async()=>structuredClone(prospectSource),engine);
 assert.equal(r.contentHash,'97b9d95d8e3dfcbeabd6a36681fc832eff7c95c11163fee5a3c657eabd079b16');
 assert.equal(sha256(r.html),r.contentHash);
 assert.doesNotMatch(r.html,/data-mos-undertone-service-count/);
 const publicPreview=renderPremiumProspect(prospectSource.brief,registry,templates);
 assert.match(publicPreview.html,/data-mos-undertone-service-count/);
 assert.notEqual(sha256(publicPreview.html),r.contentHash);
});

for(const template of ['sillage','onda','fellgate'])for(const mode of ['synthetic','public-source'])test(template+' '+mode+' hero offers exact local navigation',()=>{
 const url=mode==='synthetic'?'':'https://example.com/';
 const input={mode,template,name:'Muster Studio Nord',officialUrl:url,checkedOn:url?'2026-12-24':'',services:[{label:'Individuelle Beratung',sourceUrl:url}]};
 const r=renderPremiumProspect(input,registry,templates);
 const hero=r.html.match(/<main id="main">([\s\S]*?)<section class="mos-premium"/)?.[1];assert(hero);
 const nav=hero.match(/<nav class="[^"]*mos-hero-actions[^"]*" aria-label="Demo-Navigation">([\s\S]*?)<\/nav>/)?.[1];assert(nav);
 assert.match(nav,/<a[^>]*href="#mos-kontakt"[^>]*>Anfrageablauf ausprobieren<\/a>/);
 assert.match(nav,/<a[^>]*href="#mos-fakten"[^>]*>Leistungen ansehen<\/a>/);
 assert.equal((nav.match(/<a\b/g)||[]).length,2);
 assert.match(r.html,/<style data-mos-hero-actions>/);
 if(template==='onda'){
  assert.match(hero,/<h1[^>]*aria-label="Muster Studio Nord – Designstudie"[^>]*>/);
  assert.match(hero,/<span class="hero__glyphs">Hallo<\/span>/);
  assert.doesNotMatch(hero,/<span class="hero__glyphs">Kontaktablauf ansehen<\/span>/);
  assert.match(r.html,/#hero \.hero__title \.hero__period,#hero \.hero__title \.hero__period \*\{pointer-events:none\}/);
  assert.match(r.html,/#hero \.mos-hero-actions\.hero__link\{position:relative;z-index:3;pointer-events:auto\}/);
 }
 if(template==='sillage'){
  assert.equal([...hero.matchAll(/data-glyph="([^"]+)"/g)].map(m=>m[1]).join(''),'DESIGN·');
  assert.match(hero,/<div class="hero__info mos-sillage-hero-info">/);
  assert.match(r.html,/#hero \.mos-sillage-hero-info\{grid-template-columns:minmax\(0,1fr\) minmax\(0,2fr\)/);
  assert.match(r.html,/#hero \.mos-sillage-hero-info \.mos-hero-actions\{grid-column:1\/-1;justify-self:start;width:100%/);
 }
 assert.equal(r.premium.pinnedRuntime,true);assert.equal(r.published,false);
 const legacy=renderPremiumProspect(input,registry,templates,undefined,false);
 assert.doesNotMatch(legacy.html,/data-mos-hero-actions/);
});
test('Onda accessible company name is escaped without altering the five-glyph visual title',()=>{
 const r=renderPremiumProspect({mode:'synthetic',template:'onda',name:'Muster "Design" Nord',officialUrl:'',checkedOn:'',services:[{label:'Beratung',sourceUrl:''}]},registry,templates);
 assert.match(r.html,/id="hero-title" aria-label="Muster &quot;Design&quot; Nord – Designstudie" style="--len:5"/);
 assert.match(r.html,/<span class="hero__glyphs">Hallo<\/span>/);
});

for(const [template,company,service,label,choices] of [
 ['hwaro','Muster Küche Nord','Mittagstisch','Beispiel-Anliegen',['Speisekarte / Angebot erfragen','Tischwunsch vorbereiten (Beispiel)']],
 ['glaze','Muster Nails Nord','Maniküre','Beispiel-Anliegen',['Leistungsdetails erfragen','Terminwunsch vorbereiten (Beispiel)']],
 ['pipit','Muster Logopädie Nord','Sprachtherapie','Beispiel-Anliegen',['Erstkontakt vorbereiten','Fragen zum Ablauf sammeln']],
 ['two-buckets','Muster Autopflege Nord','Innenraumreinigung','Fahrzeuggröße (Beispiel)',['Kleinwagen','Mittelklasse','SUV / Van']]
])test(template+' has sector-specific public inquiry choices, without real action',()=>{
 const input={mode:'synthetic',template,name:company,officialUrl:'',checkedOn:'',services:[{label:service,sourceUrl:''}]};
 const r=renderPremiumProspect(input,registry,templates);
 const mock=r.html.match(/<details class="mos-prospect-mock">[\s\S]*?<\/details>/)?.[0];assert(mock);
 assert(mock.includes('<label>'+label+' <select>'));
 for(const choice of choices)assert(mock.includes('<option>'+choice+'</option>'));
 assert.doesNotMatch(mock,/<option>Erstberatung<\/option>/);
 assert.match(mock,/<button disabled type="button">Anfrage senden \(deaktiviert\)<\/button>/);
 assert.doesNotMatch(mock,/<input|<form|<textarea/);
 assert.equal(r.premium.pinnedRuntime,true);assert.equal(r.published,false);
 const legacy=renderPremiumProspect(input,registry,templates,undefined,false);
 assert.match(legacy.html,/<option>Erstberatung<\/option>/);
 if(template==='hwaro'){
  assert.match(r.html,/<h1[^>]*id="opening-title"[^>]*>Muster Küche Nord<\/h1>/);
  assert.match(r.html,/<strong>Anfrageweg<\/strong><span>Test – keine Reservierung<\/span>/);
 }
 if(template==='two-buckets'){
  assert.match(r.html,/<h1[^>]*id="wash-title" aria-label="Muster Autopflege Nord – Designstudie"/);
 }
})

// Public commerce preview regression from real browser export. Keep the old private receipt bytes.
{
const services=['Notizbuch aus Papier','Aufbewahrungsbox','Schreibtisch-Organizer'].map(label=>({label,sourceUrl:''}));
const input={mode:'synthetic',template:'isle-thorne',name:'Muster Atelier Nord',officialUrl:'',checkedOn:'',services};
test('real shop demo capabilities appear in the export, not generic service copy',()=>{
 const pkg=prospectPackage(input);
 assert.match(pkg.draft.problem,/Produkt/);
 assert.match(pkg.draft.solution,/lokale[mn]? Test-Anfragekorb/);
 assert.doesNotMatch(pkg.draft.solution,/strukturierte Leistungen/);
 assert.match(pkg.draft.how_it_works.join(' '),/Menge/);
 assert.match(pkg.draft.cta,/Test-Anfragekorb/);
 assert.ok(pkg.offer.scope.some(x=>/Test-Anfragekorb.*(?:Menge|Anzahl)/.test(x)));
 assert.ok(pkg.offer.scope.some(x=>/Desktop.*Mobil/.test(x)));
 assert.equal(pkg.published,false);assert.equal(pkg.offer.externalActions,false);
 assert.equal(pkg.reviewRequired,true);assert.equal(pkg.offer.status,'proposal_not_sent');
 const r=renderPremiumProspect(input,registry,templates);
 for(const label of services.map(x=>x.label))assert.ok(r.html.includes(label));
 for(const item of pkg.offer.scope)assert.ok(r.html.includes(item));
 assert.match(r.html,/Checkout deaktiviert/);
 assert.match(r.html,/keine Speicherung, Bestellung oder Zahlung/);
});
test('public-source mode preserves only the supplied products and does not imply real prices, buyers or a live shop',()=>{
 const data={mode:'public-source',template:input.template,name:'Test Atelier',officialUrl:'https://example.com/',checkedOn:'2026-12-25',services:services.slice(0,2).map((v,i)=>({...v,sourceUrl:'https://example.com/katalog/'+i}))};
 const pkg=prospectPackage(data);
 assert.deepEqual(pkg.facts.services,data.services);
 assert.equal(pkg.published,false);assert.equal(pkg.offer.externalActions,false);
 assert.match(pkg.draft.faq[0].answer,/kein(?:e|en)? (?:Live-Shop|Bestellung|Zahlung)/i);
 assert.ok(pkg.offer.open.some(x=>/Preis und Bestand/.test(x)));
 assert.doesNotMatch(pkg.draft.solution,/\d+\s*(?:€|%|Euro)/);
});
test('ordinary service offers retain existing service semantics and do not inherit shop copy',()=>{
 const pkg=prospectPackage({...input,template:'undertone',name:'Muster Salon Nord',services:[{label:'Haarschnitt',sourceUrl:''}]});
 assert.match(pkg.draft.solution,/strukturierte Leistungen/);
 assert.doesNotMatch(pkg.draft.solution,/Test-Anfragekorb/);
 assert.deepEqual(pkg.offer.scope,['Responsive Website mit der gewählten Studio-Designsprache','Leistungsübersicht und klarer Anfrageweg','Fachliche Abnahme sowie spätere technische Anbindung nach separater Vereinbarung']);
});


test('historical private render keeps the pre-change commerce result bytes',()=>{
 const legacy=renderPremiumProspect(input,registry,templates,undefined,false);
 assert.equal(sha256(legacy.html),'53541ece5be1c877fd9a7c0c49f2e7cd1a51797ac66111913d65f02dec1f7276');
 assert.match(legacy.draft.solution,/strukturierte Leistungen/);
});

}

// Public Handwerk offer: actual local form capabilities, no commitments.
{
const {registry,templates}=loadEngine();
const input={mode:'synthetic',template:'ashlar',name:'Muster Handwerk Nord',officialUrl:'',checkedOn:'',services:['Dachsanierung','Fassadenarbeiten','Wartung'].map(label=>({label,sourceUrl:''}))};
test('handwerk offer describes the demonstrated scope and field, not a generic contact path',()=>{
 const p=prospectPackage(input),r=renderPremiumProspect(input,registry,templates);
 assert.match(p.draft.solution,/Umfang/);assert.match(p.draft.solution,/kein Upload/);
 assert.ok(p.offer.scope.some(x=>/Leistung.*Umfang/.test(x)));
 assert.ok(p.offer.scope.some(x=>/Desktop.*Mobil/.test(x)));
 assert.match(r.html,/Ungefährer Umfang \(Beispiel\)/);
 assert.match(r.html,/Foto-Platzhalter – kein Upload/);assert.match(r.html,/Anfrage senden \(deaktiviert\)/);
 for(const row of p.offer.scope)assert.ok(r.html.includes(row));
 assert.equal(p.offer.externalActions,false);assert.equal(p.published,false);
});
test('real source facts do not become approved project estimates or commitments',()=>{
 const url='https://example.com/';const p=prospectPackage({...input,mode:'public-source',officialUrl:url,checkedOn:'2026-12-25',services:input.services.slice(0,1).map(s=>({...s,sourceUrl:url}))});
 assert.equal(p.facts.services.length,1);assert.match(p.draft.faq[0].answer,/keine.*Buchung/i);
 assert.doesNotMatch(p.draft.solution,/\d+\s*(?:€|%|Euro)/);
 assert.ok(p.offer.open.some(x=>/Preis/.test(x)));assert.equal(p.reviewRequired,true);
});
test('historical private render stays byte identical',()=>{
 const legacy=renderPremiumProspect(input,registry,templates,undefined,false);
 assert.equal(sha256(legacy.html),'0746a767850a3c79fb2610033fb3cb94139b0a6e9844090eb7365203b8826151');
 assert.match(legacy.draft.solution,/strukturierte Leistungen/);
});

}
