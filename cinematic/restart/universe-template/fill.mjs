// Fill pipeline: validated CompanyProfile + TrendSignals -> { html, manifest }. Pure and deterministic.
// The manifest says for every slot where its value came from (profile field + origin, trend signal, preset) or that
// it is open. Open slots are shown as visible "Offen" boxes in the demo; nothing is invented to fill them
// (no testimonials, prices, ratings, statistics or promises — Money Engine rule).
import { createHash } from 'node:crypto';
import { validateProfile, validateTrends } from './schema.mjs';
import { buildTheme, contrastChecks } from './theme.mjs';
import { emphasis } from './trends.mjs';
import { renderPage } from './render.mjs';

export const TEMPLATE_ID = 'universe-cursor-crew';
export const TEMPLATE_VERSION = '1.0.0';
export const SECTION_ORDER = Object.freeze({
  friseur: Object.freeze(['hero', 'leistungen', 'fokus', 'ueber', 'beweis', 'kontakt']),
  handwerk: Object.freeze(['hero', 'leistungen', 'fokus', 'beweis', 'ueber', 'kontakt']),
  praxis: Object.freeze(['hero', 'ueber', 'leistungen', 'fokus', 'beweis', 'kontakt']),
  allgemein: Object.freeze(['hero', 'leistungen', 'fokus', 'ueber', 'beweis', 'kontakt']),
});
const FILLER_ROLES = ['Layout', 'Farben', 'Typografie', 'Abstände', 'Mobil', 'Kontrast', 'Tastatur', 'Tempo', 'Bildplätze', 'Qualität', 'Struktur', 'Feinschliff'];
export const CREW_SIZE = 20;

const originOf = (profile, field) => {
  const hit = profile.sources.find((s) => s.field === field || field.startsWith(s.field + '.') || s.field.startsWith(field + '.'));
  return hit ? `${hit.origin}${hit.ref ? ` (${hit.ref})` : ''}` : profile.fictional ? 'sample' : 'operator';
};

function slot(manifest, id, value, source, note) {
  manifest.slots.push({ id, status: value ? 'filled' : 'open', source: value ? source : null, ...(note ? { note } : {}) });
  return value;
}

// Builds the resolved content model the renderer consumes, recording every decision in the manifest.
export function resolve(profile, trends) {
  const manifest = { slots: [], open: [], warnings: [] };
  const theme = buildTheme(profile);
  const emph = emphasis(profile, trends);
  const firstService = emph.services[0]?.title ?? '';
  const composedSubline = firstService ? `${firstService}${profile.city ? ` in ${profile.city}` : ''}` : '';
  const model = {
    brand: slot(manifest, 'brand.name', profile.brand.name, originOf(profile, 'brand.name')),
    logoText: profile.brand.logoText || profile.brand.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase(),
    claim: slot(manifest, 'hero.claim', profile.claim || profile.brand.name, profile.claim ? originOf(profile, 'claim') : 'composed:brand.name'),
    subline: slot(manifest, 'hero.subline', profile.subline || composedSubline, profile.subline ? originOf(profile, 'subline') : 'composed:services[0]+city'),
    about: slot(manifest, 'about', profile.about, originOf(profile, 'about')),
    services: emph.services,
    focus: emph.focus,
    proof: profile.proof,
    contact: profile.contact,
    cta: emph.cta,
    images: profile.images,
    industry: profile.industry,
    city: profile.city,
    fictional: profile.fictional,
    order: SECTION_ORDER[profile.industry],
  };
  slot(manifest, 'services', emph.services.length ? `${emph.services.length} Leistungen` : '', originOf(profile, 'services'),
    emph.reordered ? 'Reihenfolge nach Trend-Radar-Passung' : undefined);
  slot(manifest, 'focus', emph.focus ? emph.focus.service.title : '', emph.focus ? `trend:${emph.focus.signalId}` : null,
    emph.focus ? undefined : 'kein Trend passt zu einer vorhandenen Leistung — Abschnitt bleibt aus');
  slot(manifest, 'proof', profile.proof.length ? `${profile.proof.length} bestätigte Nachweise` : '', 'operator (verified)',
    profile.proof.length ? undefined : 'nur echte, vom Inhaber bestätigte Nachweise; keine erfundenen Stimmen');
  for (const k of ['phone', 'email', 'address', 'hours']) slot(manifest, `contact.${k}`, profile.contact[k], originOf(profile, `contact.${k}`));
  slot(manifest, 'cta.label', emph.cta.label, emph.cta.from);
  slot(manifest, 'colors.accent', theme.tokens.accent, theme.colorSource, theme.notes.join('; ') || undefined);
  slot(manifest, 'images', profile.images.filter((i) => i.rightsConfirmed).length ? 'bestätigte Bilder' : '', 'operator',
    'Bilder werden erst nach Rechte-Bestätigung und Selbst-Hosting eingesetzt; bis dahin Bildplatz');
  manifest.open = manifest.slots.filter((s) => s.status === 'open').map((s) => s.id);
  manifest.trend = { used: emph.focus ? [emph.focus.signalId] : [], unused: emph.unused, risks: emph.risks, ctaFrom: emph.cta.from };
  model.crewNames = crewNames(model);
  manifest.crew = model.crewNames;
  return { model, theme, manifest };
}

// The cursor crew builds the customer's page: one named cursor per slot it fills, topped up with craft roles.
export function crewNames(model) {
  const names = ['Logo', 'Claim', 'Unterzeile', model.cta.label.split(' ')[0]];
  for (const s of model.services) names.push(s.title.length > 18 ? s.title.slice(0, 17) + '…' : s.title);
  if (model.focus) names.push('Fokus');
  if (model.about) names.push('Über uns');
  names.push('Kontakt');
  for (let i = 0; names.length < CREW_SIZE; i++) names.push(FILLER_ROLES[i % FILLER_ROLES.length]);
  return names.slice(0, CREW_SIZE);
}

const canonical = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));

// Main entry. `mode: 'demo'` adds the banner, noindex and fictional/draft markers (the only mode used so far).
export function fill(profileInput, trendsInput, { mode = 'demo', generatedAt = null, rejected: extraRejected = [], warnings: extraWarnings = [] } = {}) {
  if (mode !== 'demo') throw Error('Nur der Demo-Modus ist freigegeben; Veröffentlichung läuft über Maschine OS mit Freigabe.');
  const { profile, rejected } = validateProfile(profileInput);
  const trends = validateTrends(trendsInput);
  const { model, theme, manifest } = resolve(profile, trends);
  const html = renderPage({ model, theme, mode });
  return {
    html,
    manifest: {
      template: { id: TEMPLATE_ID, version: TEMPLATE_VERSION },
      slug: profile.slug,
      brand: profile.brand.name,
      mode,
      fictional: profile.fictional,
      generatedAt,
      inputHash: createHash('sha256').update(canonical({ profileInput, trendsInput })).digest('hex'),
      outputHash: createHash('sha256').update(html).digest('hex'),
      sources: profile.sources,
      trendSource: trends.source,
      slots: manifest.slots,
      open: manifest.open,
      rejected: [...rejected, ...extraRejected],
      warnings: [...extraWarnings, ...manifest.warnings],
      trend: manifest.trend,
      crew: manifest.crew,
      theme: { tokens: theme.tokens, contrast: contrastChecks(theme.tokens) },
      scene: theme.scene,
      sectionOrder: model.order.filter((s) => s !== 'fokus' || model.focus),
      publish: { allowed: false, reason: 'Demo – nicht veröffentlicht. Veröffentlichung nur über Maschine OS: Entwurf → Panzer → Freigabe.' },
    },
  };
}
