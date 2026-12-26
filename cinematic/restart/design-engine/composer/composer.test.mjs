import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { externalRequests } from '../import.mjs';
import { compile, FUNNEL } from './compile.mjs';
import { demoBriefs, loadEngine } from './compose.mjs';
import { render } from './render.mjs';
import { keyframeNames, renameKeyframes, scopeLayers, textNodes } from './template.mjs';
import { contrast, oklch, recolor, roles, themeOf, validateTheme } from './theme.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ENGINE = join(HERE, '..');
const engine = loadEngine();
const { registry, templates } = engine;
const brief = (extra = {}) => ({ slug: 'test-page', mode: 'demo', business: { name: 'Muster Haus', niche: 'friseur' }, ...extra });
const UNDERTONE = registry.templates.find((t) => t.id === 'undertone').tokens.colors;

test('roles find paper, ink and the strongest accent', () => {
  const r = roles(UNDERTONE);
  assert.deepEqual([r.paper, r.ink, r.accent], ['#ffffff', '#0e0e0e', '#d3261e']);
  assert.equal(roles({ '--color-1': '#ffffff', '--color-2': '#777777', '--color-3': '#000000' }).accent, '#000000');
});

test('recolor keeps the palette for its own theme and maps every role onto a brand theme', () => {
  assert.deepEqual(recolor(UNDERTONE, themeOf(UNDERTONE)), UNDERTONE);
  const theme = { paper: '#f4f1ea', ink: '#14171a', accent: '#1f5f8b' };
  const out = recolor(UNDERTONE, theme);
  assert.equal(out['--color-6'], theme.paper);
  assert.equal(out['--color-2'], theme.ink);
  assert.equal(out['--color-3'], theme.accent);
  const turned = oklch(out['--color-5']).H - oklch(UNDERTONE['--color-5']).H;
  const wanted = oklch(theme.accent).H - oklch(UNDERTONE['--color-3']).H;
  assert.ok(Math.abs(((turned - wanted + 540) % 360) - 180) < 4, 'second accent turns with the first');
  assert.ok(Object.values(out).every((v) => /^#[0-9a-f]{6}$/.test(v)));
  assert.deepEqual(UNDERTONE['--color-3'], '#d3261e', 'input stays unchanged');
});

test('a theme without readable ink on paper is refused', () => {
  assert.throws(() => validateTheme({ paper: '#ffffff', ink: '#aaaaaa', accent: '#ff0000' }), /contrast/);
  assert.throws(() => validateTheme({ paper: 'white', ink: '#000', accent: '#f00' }), /hex/);
  assert.ok(contrast('#000000', '#ffffff') > 20);
});

test('every template splits into parts with two fonts and one markup block per registry section', () => {
  for (const t of registry.templates) {
    const tpl = templates.get(t.id);
    assert.ok(tpl.fonts.body && tpl.fonts.display, t.id);
    assert.deepEqual([...tpl.sections.keys()].sort(), t.sections.map((s) => s.anchor).sort(), t.id);
    for (const name of tpl.parts.keys()) if (name.startsWith('section:')) assert.ok(tpl.sections.has(name.slice(8)), `${t.id} ${name}`);
  }
});

test('scopeLayers wraps layer rules in @scope and keeps keyframes global', () => {
  const css = '@supports (x: y) {\n@layer scenes {\nhtml { --e: 1; }\n.a { animation-name: k; }\n@keyframes k { 0% { opacity: 0; } }\n}\n}';
  const out = scopeLayers(css, '(#s)');
  assert.match(out, /@layer scenes \{\n@scope \(#s\) \{\n:scope \{ --e: 1; \}\n\.a \{ animation-name: k; \}/);
  assert.match(out, /\}\n@keyframes k \{ 0% \{ opacity: 0; \} \}\n\}\n\}$/);
  assert.equal(out.split('{').length, out.split('}').length);
});

test('renameKeyframes renames whole names only', () => {
  const css = '@keyframes motion-rise { } @keyframes motion-rise-dot { } .x { animation-name: motion-rise, motion-rise-dot; view-timeline: --motion-rise; }';
  const out = renameKeyframes(css, keyframeNames(css), '--onda');
  assert.equal(out, '@keyframes motion-rise--onda { } @keyframes motion-rise-dot--onda { } .x { animation-name: motion-rise--onda, motion-rise-dot--onda; view-timeline: --motion-rise; }');
});

test('textNodes leaves placeholder, script and style content out of the text slots', () => {
  const nodes = textNodes('<p>Hi <b>you</b></p><a data-8b-placeholder="phone" href="tel:1">0161</a><img src="a"><script>x</script>');
  assert.deepEqual(nodes.filter((n) => n.slot).map((n) => n.text), ['Hi ', 'you']);
});

test('the funnel compiler orders sections by role, borrows missing roles and honours material', () => {
  const plan = compile(brief(), registry);
  assert.equal(plan.base, 'undertone');
  const order = plan.sections.map((s) => FUNNEL.indexOf(s.role));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  assert.equal(plan.sections.at(-1).role, 'kontakt');
  for (const role of ['beweis', 'risiko-umkehr', 'faq']) assert.ok(plan.sections.some((s) => s.role === role && s.template !== 'undertone'), role);
  const lean = compile(brief({ material: { team: false, references: false, prices: false } }), registry);
  assert.ok(!lean.sections.some((s) => ['team', 'beweis', 'preise'].includes(s.role)));
});

test('the compiler refuses unknown input instead of guessing', () => {
  assert.throws(() => compile(brief({ slug: 'Bad Slug' }), registry), /slug/);
  assert.throws(() => compile(brief({ mode: 'draft' }), registry), /mode/);
  assert.throws(() => compile(brief({ business: { name: 'X', niche: 'zahnarzt' } }), registry), /no template for niche/);
  assert.throws(() => compile(brief({ sections: ['undertone#nope'] }), registry), /unknown section/);
  assert.throws(() => compile(brief({ sections: ['ashlar#faq', 'onda#faq', 'undertone#contact'] }), registry), /anchor #faq/);
  assert.throws(() => compile(brief({ sections: ['undertone#opening'] }), registry), /contact section/);
  assert.throws(() => compile(brief({ material: { photos: false } }), registry), /material/);
});

// A page at design-engine/composed/<slug>/ reaches design-engine/ (= vendor/ in the source tree) through ../../
const servedFile = (url) => normalize(join(ENGINE, 'vendor', url.slice('../../'.length)));

test('demo briefs render complete, self-hosted pages with their licence duties', () => {
  const briefs = demoBriefs();
  assert.ok(briefs.length >= 3);
  for (const b of briefs) {
    const { html, report } = render(b, registry, templates);
    assert.deepEqual(externalRequests(html), [], b.slug);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/, b.slug);
    assert.match(html, /Copyright \(c\) 2026 8B/, b.slug);
    assert.match(html, /Design: <a href="https:\/\/8b\.com\/"[^>]*>8B<\/a>|>8B</, b.slug);
    for (const id of new Set(report.sections.map((s) => s.key.split('#')[0]))) if (id !== report.base) assert.match(html, new RegExp(`Sections also from:[\\s\\S]*?${id}`, 'i'), `${b.slug} notice ${id}`);
    for (const m of html.matchAll(/(?:src="|href="|url\()(\.\.\/\.\.\/[^"#?)]+)/g)) assert.ok(existsSync(servedFile(m[1])), `${b.slug}: ${m[1]}`);
    assert.doesNotMatch(html, /(?:src="|url\()img\//, `${b.slug}: unrewritten image path`);
    const defined = new Set(keyframeNames(html));
    for (const m of html.matchAll(/animation-name:\s*([^;}]+)/g)) for (const n of m[1].split(',').map((x) => x.trim())) if (n !== 'none' && !n.startsWith('var(')) assert.ok(defined.has(n), `${b.slug}: keyframes ${n}`);
    for (const m of html.matchAll(/href="#([\w-]+)"/g)) assert.match(html, new RegExp(`id="${m[1]}"`), `${b.slug}: dead link #${m[1]}`);
    assert.ok(report.questionnaire.facts.length > 0 && report.texts.demo > 0, b.slug);
  }
});

test('the brand name replaces the template name and resizes wordmarks', () => {
  const { html } = render(brief(), registry, templates);
  assert.match(html, /style="--len:11">Muster Haus</);
  assert.doesNotMatch(html, />\s*Undertone\s*</);
  assert.match(html, /<title>Muster Haus — Entwurf<\/title>/);
});

test('a live page needs every text, picture and contact detail; then it renders without demo content', () => {
  const photos = brief({ mode: 'live', sections: ['undertone#opening', 'undertone#contact'] });
  assert.throws(() => render(photos, registry, templates), /live page not ready: \d+ demo texts left; .*contact\.phone missing.*template photos/);
  const b = brief({ mode: 'live', business: { name: 'Muster Cloud', niche: 'saas' }, sections: ['murmur#noise', 'murmur#contact'] });
  const { report } = render({ ...b, mode: 'demo' }, registry, templates);
  const texts = {};
  for (const t of report.questionnaire.texts) (texts[t.section] ??= {})[t.slot] = `Echt ${t.slot}`;
  const contact = { phone: '+49 30 1234567', email: 'hallo@muster.example', formAction: '/api/lead' };
  const live = render({ ...b, texts, contact }, registry, templates);
  assert.equal(live.report.texts.demo, 0);
  assert.doesNotMatch(live.html, /noindex/);
  assert.match(live.html, /href="tel:\+49301234567"[^>]*>\+49 30 1234567</);
  assert.match(live.html, /action="\/api\/lead"/);
  const [section, slots] = Object.entries(texts)[0];
  const first = Object.keys(slots)[0];
  const same = report.questionnaire.texts.find((t) => t.section === section && t.slot === first).demo;
  assert.throws(() => render({ ...b, texts: { ...texts, [section]: { ...slots, [first]: same } }, contact }, registry, templates), /1 demo texts left/);
  assert.throws(() => render({ ...b, texts: { 'murmur#noise': { t999: 'x' } }, contact }, registry, templates), /no slot t999/);
});

test('social links follow the brief and extra template links are removed', () => {
  const contact = { social: [{ label: 'Instagram', url: 'https://instagram.com/muster' }] };
  const { html } = render(brief({ contact }), registry, templates);
  assert.match(html, /href="https:\/\/instagram\.com\/muster"[^>]*>Instagram</);
  assert.doesNotMatch(html, /tiktok/i);
});

test('brief values cannot inject markup, scripts or replacement patterns', () => {
  for (const bad of [
    { contact: { social: [{ label: 'x', url: 'javascript:alert(1)' }] } },
    { contact: { formAction: 'javascript:alert(1)' } },
    { contact: { email: 'a@b.c" onclick="x' } },
    { contact: { phone: '<script>' } },
    { lang: 'en" onload="x' },
    { theme: { accent: '#ff0000', glow: '#fff' } },
    { texts: { 'undertone#opening': { t1: '' } } },
    { meta: { title: 42 } },
    { mode: 'live', demoTexts: true },
  ]) assert.throws(() => compile(brief(bad), registry), /brief:/, JSON.stringify(bad));
  const { html } = render(brief({ meta: { title: "A $' $1 <b>", description: '$& "x"' } }), registry, templates);
  assert.match(html, /<title>A \$&#39; \$1 &lt;b&gt;<\/title>/);
  assert.match(html, /<meta name="description" content="\$&amp; &quot;x&quot;">/);
});

test('questionnaire lists only facts for sections on the page', () => {
  const { report } = render(brief({ sections: ['undertone#opening', 'undertone#contact'] }), registry, templates);
  const tpl = registry.templates.find((t) => t.id === 'undertone');
  const onPage = new Set(['opening', 'contact', 'navigation', 'footer', 'nav']);
  for (const f of report.questionnaire.facts) assert.ok(!f.sections.length || f.sections.some((s) => onPage.has(s)), f.topic);
  assert.ok(report.questionnaire.facts.length < tpl.facts.length);
});

test('translated demo copy renders but stays demo in the report', () => {
  const texts = { 'undertone#opening': { t1: 'Übersetzt' } };
  const { html, report } = render(brief({ lang: 'de', demoTexts: true, texts }), registry, templates);
  assert.match(html, /<html lang="de">/);
  assert.match(html, />Übersetzt</);
  assert.ok(report.questionnaire.texts.some((t) => t.section === 'undertone#opening' && t.slot === 't1'));
});

import {renderProspect,normalizeProspect} from './prospect-brief.mjs';
test('prospect studio uses separate templates and fact sets, no live contact, third-party imagery or publish',()=>{
 const a={mode:'synthetic',template:'undertone',name:'Muster Salon Nord',officialUrl:'',checkedOn:'',services:[{label:'Fiktiver Haarschnitt',sourceUrl:''}]};
 const b={mode:'synthetic',template:'ashlar',name:'Muster Handwerk Süd',officialUrl:'',checkedOn:'',services:[{label:'Fiktive Sanierung',sourceUrl:''}]};
 const aa=renderProspect(a,registry,templates),bb=renderProspect(b,registry,templates);
 assert.match(aa.html,/Muster Salon Nord/);assert.match(aa.html,/Fiktiver Wunschtermin/);
 assert.match(bb.html,/Muster Handwerk Süd/);assert.match(bb.html,/Ungefährer Umfang/);
 assert.ok(!aa.html.includes(b.name)&&!bb.html.includes(a.name));
 assert.equal(aa.designSource.template,'undertone');assert.equal(bb.designSource.template,'ashlar');
 for(const item of [aa,bb]){
 assert.match(item.html,/keine offizielle Unternehmenswebsite/);
 assert.match(item.html,/Anfrage senden \(deaktiviert\)/);
 assert.match(item.html,/connect-src 'none'/);
 assert.doesNotMatch(item.html,/<(?:form|script|iframe|img|object|embed)\b/i);
 assert.doesNotMatch(item.html,/<a\b[^>]*\bhref="(?!#)/i);
 assert.equal(item.offer.externalActions,false);assert.equal(item.published,false);
 }
});
test('prospect fact contract rejects external or unreviewable sources and unlabeled fiction',()=>{
 const researched={mode:'public-source',template:'fellgate',name:'Muster Prüfkanzlei GmbH',officialUrl:'https://musterkanzlei.example.com/',checkedOn:'2026-12-23',services:[{label:'Beispiel Rechtsgebiet',sourceUrl:'https://musterkanzlei.example.com/leistungen/'}]};
 const r=normalizeProspect(researched);assert.equal(r.services[0].sourceUrl,researched.services[0].sourceUrl);
 assert.throws(()=>normalizeProspect({...researched,officialUrl:'https://musterkanzlei.example.com/?auth=secret'}));
 assert.throws(()=>normalizeProspect({...researched,services:[{label:'X',sourceUrl:'https://unrelated.example.com/'}]}));
 assert.throws(()=>normalizeProspect({...researched,checkedOn:'2026-02-31'}));
 assert.throws(()=>normalizeProspect({...researched,mode:'synthetic'}));
 assert.throws(()=>normalizeProspect({...researched,services:[{label:'<script>',sourceUrl:researched.officialUrl}]}));
});

import {renderPremiumProspect} from './prospect-brief.mjs';
import {createHash} from 'node:crypto';
test('all twelve prospects retain pinned native hero, runtime, CSP hashes and no outbound actions',()=>{
 for(const t of registry.templates){
 const f={mode:'synthetic',template:t.id,name:'Muster Unternehmen',officialUrl:'',checkedOn:'',services:[{label:'Fiktive Leistung',sourceUrl:''}]};
 const r=renderPremiumProspect(f,registry,templates);
 assert.ok(r.html.includes(templates.get(t.id).runtime),t.id);
 assert.ok(r.premium.nativeScenes.includes(t.sections.find(s=>s.role==='hook').anchor),t.id);
 assert.match(r.html,/animation-timeline:view\(\)/);
 assert.match(r.html,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(r.html,/<(?:form|iframe|object|embed)\b/i);
 assert.doesNotMatch(r.html,/<a\b[^>]*\bhref="(?!#)/i);
 assert.doesNotMatch(r.html,/<img\b[^>]*\bsrc="(?!data:)/i);
 for(const script of r.html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
 const hash=createHash('sha256').update(script[1]).digest('base64');
 assert.ok(r.html.includes("'sha256-"+hash+"'"),t.id+' CSP');
 }
 assert.match(r.html,/data-mos-local-flow/);assert.match(r.html,/Anfrage senden \(deaktiviert\)/);
 if(t.id==='undertone'||t.id==='ashlar')assert.equal(r.premium.nativeScenes.length,3);
 }
});

import {prospectDesignRegistry} from './prospect-brief.mjs';
import {commerceScript,commerceScriptHash,updateCart,countCart} from './commerce-prospect.mjs';
test('unified adapter registry includes 12 native and 1 pinned MIT storefront',()=>{
 const manifest=prospectDesignRegistry(registry);
 assert.equal(manifest.templates.length,13);
 assert.equal(manifest.templates.filter(t=>t.kind==='native-8b').length,12);
 const e=manifest.templates.find(t=>t.id==='isle-thorne');assert.equal(e.kind,'mit-static-adapter');assert.equal(e.source.commit,'0d859ac0f3f69e8051e22873ba1eeb328f95c736');
 assert.equal(manifest.interactionPolicy.externalActions,false);
 const r=renderPremiumProspect({mode:'synthetic',template:'isle-thorne',name:'Muster Shop Nord',officialUrl:'',checkedOn:'',services:[{label:'Fiktives Produkt',sourceUrl:''}]},registry,templates);
 assert.match(r.html,/Copyright \(c\) 2026 Codrops/);assert.match(r.html,/Checkout deaktiviert/);
 assert.doesNotMatch(r.html,/<(?:form|iframe|object|embed|img)\b/i);
 assert.ok(r.html.includes("'sha256-"+commerceScriptHash+"'"));
 assert.equal(createHash('sha256').update(commerceScript).digest('base64'),commerceScriptHash);
 assert.doesNotMatch(commerceScript,/localStorage|fetch\(|XMLHttpRequest/);
 assert.match(r.html,/prefers-reduced-motion:reduce/);
});
test('storefront request cart is bounded local state and isolates arbitrary product IDs',()=>{
 let lines=updateCart([],'p0','add',['p0','p1']);lines=updateCart(lines,'p0','add',['p0','p1']);assert.equal(countCart(lines),2);
 assert.throws(()=>updateCart(lines,'p2','add',['p0','p1']));
 assert.deepEqual(updateCart(lines,'p0','remove',['p0','p1']),[]);
 assert.throws(()=>updateCart([{id:'p0',quantity:20}],'p0','add',['p0']));
 assert.deepEqual(updateCart(lines,'p0','clear',['p0']),[]);assert.equal(countCart(lines),2);
});

import {galleryProspectBrief} from './prospect-brief.mjs';
test('selected gallery native template creates a bounded fictional briefing without any submitted facts',()=>{
 for(const t of registry.templates){
  const brief=galleryProspectBrief('?template='+t.id);
  assert.equal(brief.template,t.id);
  assert.equal(brief.mode,'synthetic');
  assert.match(brief.name,/^Muster /);
  assert.equal(brief.officialUrl,'');
  assert.equal(brief.checkedOn,'');
  assert.ok(brief.services.length&&brief.services.every(s=>s.sourceUrl===''));
  const r=renderPremiumProspect(brief,registry,templates);
  assert.deepEqual(r.facts,brief,t.id);
  assert.equal(r.designSource.commit,t.source.commit);
  assert.match(r.html,/Anfrage senden \(deaktiviert\)/);
  assert.doesNotMatch(r.html,/<(?:form|iframe|object|embed)\b/i);
 }
});
test('gallery preselection rejects unknown, duplicate, non-native, encoded or additional data and excessive length',()=>{
 for(const search of ['',undefined,'?template=unknown','?template=__proto__','?template=isle-thorne','?template=onda&template=murmur','?template=onda&name=Muster','?template=%6fnda','?template=https://example.com','?template='+('a'.repeat(65)),'?template=onda#fragment']){
  assert.equal(galleryProspectBrief(search),null,String(search));
 }
});
