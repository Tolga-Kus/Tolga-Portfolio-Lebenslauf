// #745 P2: contact forms -> MASCHINE OS inquiry-intake, offer mode /angebot/<slug>/, own pictures per photo slot.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { externalRequests } from '../import.mjs';
import { compile } from './compile.mjs';
import { compose, demoBriefs, loadEngine, servedAt } from './compose.mjs';
import { offerEnd, offerProblem } from './offer.mjs';
import { render } from './render.mjs';

const engine = loadEngine();
const { registry, templates } = engine;
const ENDPOINT = 'https://abcdefghijklmnopqrst.supabase.co/functions/v1/inquiry-intake';
const intake = { endpoint: ENDPOINT, privacyUrl: '/datenschutz/' };
const brief = (extra = {}) => ({ slug: 'test-page', mode: 'demo', business: { name: 'Muster Haus', niche: 'friseur' }, ...extra });
const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const offer = (extra = {}) => brief({ slug: 'muster-haus-k3x9q2', mode: 'angebot', offer: { for: 'Muster Haus', until: day(30) }, ...extra });
const formsOf = (html) => [...html.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((m) => m[0]);

test('contact.intake wires the template form to the inquiry intake without shifting text slots', () => {
  const plain = render(brief(), registry, templates);
  const { html, report } = render(brief({ lang: 'de', contact: { intake } }), registry, templates);
  const [form] = formsOf(html).filter((f) => f.includes('data-mos-intake'));
  assert.match(form, new RegExp(`action="${ENDPOINT}" data-mos-intake="${ENDPOINT}" data-mos-offer="site:test-page"`));
  assert.match(form, /<span class="m-field__label">E-Mail<\/span><input class="m-field__input" name="email" type="email" autocomplete="email" maxlength="254" required>/);
  assert.match(form, /name="contact" type="text" autocomplete="tel">/, 'the "phone or email" field turns into an optional phone field');
  assert.match(form, /<input name="website" tabindex="-1" autocomplete="off">/);
  assert.match(form, /<input type="checkbox" name="notice_ack" required> <span>Ich habe die <a href="\/datenschutz\/"[^>]*>Datenschutzhinweise<\/a> gelesen\.<\/span><\/label><button/);
  assert.equal(html.match(/<script data-8b-part="mos-intake">/g).length, 1);
  assert.match(html, /<style data-8b-part="mos-intake">[\s\S]*<\/head>/);
  assert.match(html, /"sent":"Danke!/);
  assert.equal(report.texts.total, plain.report.texts.total, 'added labels are not text slots');
  assert.equal(report.form, 'inquiry-intake');
  assert.equal(plain.report.form, 'demo');
  assert.deepEqual(externalRequests(html), []);
  assert.doesNotMatch(plain.html, /mos-intake/, 'no script and no style without intake');
});

test('a template form without a name field cannot reach the intake and keeps a live page back', () => {
  const b = brief({ base: 'onda', business: { name: 'Muster Studio', niche: 'x' }, contact: { intake } });
  const { html, report } = render(b, registry, templates);
  const forms = formsOf(html);
  const news = forms.find((f) => f.includes('footer__news'));
  assert.ok(news && !news.includes('data-mos-intake') && news.includes('action="#"'));
  assert.ok(forms.some((f) => f.includes('data-mos-intake') && f.includes('name="notice_ack"')));
  assert.ok(report.open.some((p) => /footer.*form without a name field/.test(p)), report.open.join('\n'));
});

test('intake settings are checked strictly', () => {
  for (const bad of [
    { endpoint: 'http://abcdefghijklmnopqrst.supabase.co/functions/v1/inquiry-intake', privacyUrl: '/d' },
    { endpoint: 'https://evil.example/functions/v1/inquiry-intake', privacyUrl: '/d' },
    { endpoint: ENDPOINT },
    { endpoint: ENDPOINT, privacyUrl: 'javascript:alert(1)' },
    { endpoint: ENDPOINT, privacyUrl: '/d', offerHint: '<b>' },
    { endpoint: ENDPOINT, privacyUrl: '/d', secret: 'x' },
    'https://x',
  ]) assert.throws(() => compile(brief({ contact: { intake: bad } }), registry), /brief: contact\.intake/, JSON.stringify(bad));
  assert.throws(() => compile(brief({ contact: { intake, formAction: '/api' } }), registry), /formAction or intake/);
  const { html } = render(brief({ contact: { intake: { ...intake, offerHint: 'kampagne: winter/2027' } } }), registry, templates);
  assert.match(html, /data-mos-offer="kampagne: winter\/2027"/);
});

test('an offer is a dated, noindex draft for one prospect with a guess-proof slug', () => {
  const { html, report } = render(offer({ offer: { for: 'Salon <Rot> & Co', until: day(30) } }), registry, templates);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /Entwurf für <strong>Salon &lt;Rot&gt; &amp; Co<\/strong> · gültig bis \d\d\.\d\d\.\d{4}/);
  assert.match(html, new RegExp(`if \\(Date\\.now\\(\\) > ${offerEnd(day(30))}\\)`));
  assert.equal(report.offer.for, 'Salon <Rot> & Co');
  for (const [bad, why] of [
    [offer({ slug: 'muster-haus' }), /random part/],
    [offer({ offer: { for: 'X', until: '31.01.2027' } }), /date like/],
    [offer({ offer: { for: 'X', until: day(120) } }), /at most 90 days/],
    [offer({ offer: { for: ' ', until: day(3) } }), /offer\.for/],
    [offer({ offer: undefined }), /required in mode "angebot"/],
    [brief({ offer: { for: 'X', until: day(3) } }), /belongs to mode "angebot"/],
  ]) assert.throws(() => compile(bad, registry), why);
  assert.equal(offerProblem(offer({ offer: { for: 'X', until: '2027-01-31' } }), Date.parse('2027-01-01')), null);
});

test('the build writes only a short notice for an expired offer', () => {
  const dir = mkdtempSync(join(tmpdir(), 'offer-'));
  try {
    const b = offer({ contact: { intake } });
    const report = compose(b, dir, { engine, now: offerEnd(b.offer.until) + 1 });
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.equal(report.expired, true);
    assert.match(html, /Dieses Angebot ist abgelaufen/);
    assert.match(html, /noindex/);
    assert.doesNotMatch(html, /<form|data-8b|undertone/i);
    const fresh = compose(b, dir, { engine, now: Date.now() });
    assert.equal(fresh.expired, undefined);
    assert.match(readFileSync(join(dir, 'index.html'), 'utf8'), /data-mos-offer="angebot:muster-haus-k3x9q2"/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(servedAt(offer()), { dir: ['angebot', 'muster-haus-k3x9q2'], assetBase: '../../design-engine/' });
  assert.deepEqual(servedAt(brief()).dir, ['design-engine', 'composed', 'test-page']);
});

test('own pictures replace template photos per slot and every slot is listed for picture briefings', () => {
  const sections = ['undertone#opening', 'undertone#contact'];
  const before = render(brief({ sections }), registry, templates).report;
  const slots = before.questionnaire.photos.filter((p) => p.section === 'undertone#opening');
  assert.ok(slots.length >= 1 && slots.every((p) => p.demo.startsWith('img/') && p.own === null));
  const media = { 'undertone#opening': Object.fromEntries(slots.map((p) => [p.slot, `/media/muster/${p.slot}.webp`])) };
  const { html, report } = render(brief({ sections, media }), registry, templates);
  assert.match(html, /src="\/media\/muster\/i1\.webp"/);
  assert.ok(!report.open.some((p) => p.startsWith('undertone#opening:')), report.open.join('\n'));
  assert.ok(report.questionnaire.photos.filter((p) => p.section === 'undertone#opening').every((p) => p.own));
  assert.throws(() => render(brief({ sections, media: { 'undertone#opening': { i99: '/a.webp' } } }), registry, templates), /no photo slot i99/);
  for (const bad of ['https://images.example/a.jpg', '/../a.jpg', '/a.svg', '/a.jpg" onerror="x']) {
    assert.throws(() => compile(brief({ media: { 'undertone#opening': { i1: bad } } }), registry), /brief: media/, bad);
  }
});

test('a srcset of a replaced template photo is dropped so the browser cannot fetch the demo picture', () => {
  const b = brief({ base: 'hwaro', business: { name: 'Muster Grill', niche: 'x' } });
  const { report } = render(b, registry, templates);
  const slot = report.questionnaire.photos.find((p) => p.demo.includes('photo-1614119068601'));
  const { html } = render({ ...b, media: { [slot.section]: { [slot.slot]: '/media/grill.webp' } } }, registry, templates);
  const img = html.match(/<img\b[^>]*src="\/media\/grill\.webp"[^>]*>/)[0];
  assert.doesNotMatch(img, /srcset/);
});

test('the offer example in briefs/ stays private: offer mode, intake on, not a studio draft', () => {
  const offers = demoBriefs().filter((b) => b.mode === 'angebot');
  assert.ok(offers.length >= 1);
  for (const b of offers) {
    assert.ok(b.contact?.intake, b.slug);
    assert.equal(servedAt(b).dir[0], 'angebot');
  }
});
