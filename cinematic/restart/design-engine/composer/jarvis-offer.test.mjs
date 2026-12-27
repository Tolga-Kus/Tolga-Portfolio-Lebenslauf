import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { loadEngine } from './compose.mjs';
import { INTAKE_ENDPOINT, offerBrief, writeOfferBrief } from './jarvis-offer.mjs';
import { render } from './render.mjs';

const { registry, templates } = loadEngine();
const NOW = Date.parse('2026-12-19T06:00:00Z');
const draft = (topic = 'Friseursalon') => ({
  topic_title: topic, hero: { headline: `${topic} für deinen neuen Look`, subheadline: 'Für alle, die einen gepflegten Haarschnitt möchten.' },
  problem: 'Oft fehlt eine klare Beratung.', solution: 'Persönliche Beratung vor jedem Schnitt.', benefits: ['Beratung', 'Schnitt', 'Pflege'],
  how_it_works: ['Anfragen', 'Beraten', 'Schneiden'], faq: [{ question: 'Was kostet es?', answer: 'Nach Absprache.' }], cta: 'Kostenlos anfragen',
});
const opts = { slug: 'salon-lena-angebot-a1b2c3', forName: 'Salon Lena', until: '2027-01-15' };

test('branch template, offer mode, enquiry form, expiry bar', () => {
  const b = offerBrief(draft(), registry, templates, opts, NOW);
  assert.equal(b.base, 'undertone');
  assert.equal(b.mode, 'angebot');
  assert.deepEqual(b.offer, { for: 'Salon Lena', until: '2027-01-15' });
  assert.equal(b.contact.intake.endpoint, INTAKE_ENDPOINT);
  const { html, report } = render(b, registry, templates);
  assert.equal(report.form, 'inquiry-intake');
  assert.match(html, /Entwurf für Salon Lena/);
  assert.match(html, /noindex/);
});

test('restaurant draft gets the restaurant template', () => {
  assert.equal(offerBrief(draft('Restaurant'), registry, templates, { ...opts, forName: 'Trattoria Roma' }, NOW).base, 'hwaro');
});

test('refuses bad slug, name, expiry and markup in the draft', () => {
  assert.throws(() => offerBrief(draft(), registry, templates, { ...opts, slug: 'Salon Lena' }, NOW), /slug/);
  assert.throws(() => offerBrief(draft(), registry, templates, { ...opts, forName: '<script>' }, NOW), /Empfänger/);
  assert.throws(() => offerBrief(draft(), registry, templates, { ...opts, until: '2028-12-31' }, NOW), /days ahead/);
  assert.throws(() => offerBrief({ ...draft(), cta: '<b>x</b>' }, registry, templates, opts, NOW), /Ungültiger Jarvis-Entwurf/);
});

test('never overwrites an existing offer', () => {
  const b = offerBrief(draft(), registry, templates, opts, NOW);
  assert.throws(() => writeOfferBrief('/nonexistent', b, () => true), /schon ein Angebot/);
});

test('an offer page never keeps a template demo phone / e-mail: every such link leads to the form', () => {
  for (const topic of ['Friseursalon', 'Restaurant', 'Nagelstudio', 'Fahrschule', 'Logopädie', 'Kreativagentur']) {
    const b = offerBrief(draft(topic), registry, templates, opts, NOW);
    const { html } = render(b, registry, templates);
    const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ');
    assert.doesNotMatch(html, /href="(?:tel|mailto):/, topic);
    assert.doesNotMatch(text, /\.example|\d{3,}[ ]\d{3}[ ]\d{3,}/, topic);
    assert.equal((html.match(/id="mos-anfrage"/g) ?? []).length, 1, topic);
    assert.match(html, /<form[^>]*id="mos-anfrage"/, topic);
  }
});

test('all twelve German business offers keep the approved content and have one usable, localised form', () => {
  const cases = ['Friseursalon', 'Bauunternehmen', 'Kreativagentur', 'Designstudio', 'Software', 'Kanzlei',
    'Restaurant', 'Nagelstudio', 'Logopädie', 'Podologie', 'Fahrschule', 'Autopflege'];
  const bases = new Set();
  for (const topic of cases) {
    const b = offerBrief(draft(topic), registry, templates, opts, NOW);
    bases.add(b.base);
    const { html } = render(b, registry, templates);
    const form = html.match(/<form\b[^>]*data-mos-intake=[\s\S]*?<\/form>/g);
    assert.equal(form?.length, 1, topic);
    assert.match(form[0], /Name<input/);
    assert.match(form[0], /E-Mail<input/);
    assert.match(form[0], /Nachricht<textarea/);
    assert.match(form[0], /type="submit">Anfrage senden</);
    assert.match(form[0], /name="notice_ack" required/);
    assert.doesNotMatch(form[0], /name="shop"|Your name|Send it|next Monday/);
    assert.doesNotMatch(html, /href="https:\/\/(?:www\.)?(?:instagram|tiktok)\.com\/?"/i);
    assert.doesNotMatch(html, /<dd>Noch offen<|>Weitere Frage offen<|>Ihre Vorteile</);
    assert.ok(html.includes('Was kostet es?') && html.includes('Nach Absprache.'));
    assert.ok(html.includes('data-8b-credit') && html.includes('noindex'));
  }
  assert.equal(bases.size, 12);
});

test('website offer contact is clearly addressed to MASCHINE OS rather than the prospect salon',()=>{
 const b=offerBrief({...draft(),cta:'Friseurtermin buchen'},registry,templates,opts,NOW);
 const {html}=render(b,registry,templates);
 assert.match(html,/Webseitenangebot besprechen/);
 assert.match(html,/Anfrage an MASCHINE OS/);
 assert.doesNotMatch(html,/<a[^>]*href="#mos-kontakt"[^>]*>Friseurtermin buchen</);
});
