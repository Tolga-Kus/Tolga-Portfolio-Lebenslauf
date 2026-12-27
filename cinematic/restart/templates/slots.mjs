// Content slots of the template pages (original code). Fills <!--SLOT:name--> markers at build time
// from the same service catalogue the portfolio uses (refine/content.json). No invented references.

const LABELS = {
  logistik: 'Logistik', office: 'Büro & Kommunikation', sales: 'Vertrieb', shop: 'E-Commerce', social: 'Social Media',
  web: 'Webseiten & Funnel', dev: 'Softwareentwicklung', automation: 'Automatisierung', production: 'Medienproduktion',
  control: 'Jarvis & Unternehmenssteuerung',
};
export const KARUSSELL_SERVICES = ['logistik', 'sales', 'shop', 'web', 'automation'];
const CONTACT = '../../../#kontakt';
const serviceHref = (id) => '../../leistung-' + id + '.html';

const e = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const COLOR = /^#[0-9a-f]{6}$/i;
const art = (title, kicker, color, seed) => `data-art-title="${e(title)}" data-art-kicker="${e(kicker)}" data-art-color="${e(color)}" data-art-seed="${seed}"`;

function validate(content) {
  if (!Array.isArray(content) || content.length !== Object.keys(LABELS).length) throw new Error('Template content: service catalogue mismatch');
  for (const s of content) {
    if (!LABELS[s.id]) throw new Error('Template content: unknown service ' + s.id);
    if (!COLOR.test(s.color)) throw new Error('Template content: invalid colour for ' + s.id);
    for (const k of ['title', 'benefit', 'problem', 'solution', 'kpi', 'proof']) if (typeof s[k] !== 'string' || !s[k]) throw new Error(`Template content: ${s.id}.${k} missing`);
  }
  return new Map(content.map((s) => [s.id, s]));
}

function serviceCards(services) {
  return '<ul class="tpl-grid">' + services.map((s) => `<li class="tpl-card"><div class="tpl-art" style="--tone:${s.color}" aria-hidden="true"></div><div class="tpl-body"><p class="tpl-eyebrow">${e(LABELS[s.id])}</p><h3>${e(s.title)}</h3><p>${e(s.benefit)}</p><a href="${serviceHref(s.id)}">Leistungswelt ansehen</a></div></li>`).join('') + '</ul>';
}

function galeriePictures(services) {
  const items = [];
  services.forEach((s, i) => {
    items.push(`<figure class="corridor__item"><img class="corridor__img" width="960" height="1200" alt="${e(LABELS[s.id] + ': ' + s.title)}" ${art(s.title, LABELS[s.id], s.color, i * 2 + 1)}></figure>`);
    items.push(`<figure class="corridor__item"><img class="corridor__img" width="960" height="1200" alt="${e(LABELS[s.id] + ' – Nutzen: ' + s.benefit)}" ${art(s.benefit, LABELS[s.id] + ' · Nutzen', s.color, i * 2 + 2)}></figure>`);
  });
  return items.join('\n');
}

function galerieLinks(services) {
  return services.map((s) => `<li><a href="${serviceHref(s.id)}">${e(LABELS[s.id])}</a></li>`).join('');
}

function karussellFacts(s) {
  return [
    ['Problem', s.problem], ['Zielprozess', s.solution], ['Nutzen', s.benefit], ['Kennzahl', s.kpi],
    ...(Array.isArray(s.rows) ? s.rows.slice(0, 2).map((r) => ['Beispiel', r]) : []), ['Nachweis', s.proof + ' · Beispieldaten'],
  ];
}

function karussellScenes(map) {
  return KARUSSELL_SERVICES.map((id, n) => {
    const s = map.get(id);
    const cards = [s.title, s.benefit, s.kpi, ...(s.rows ?? []).slice(0, 3)].slice(0, 6).map((title, k) =>
      `<div class="carousel__cell"><div class="card" ${art(title, LABELS[id], s.color, n * 10 + k + 1)}><div class="card__face card__face--front"></div><div class="card__face card__face--back"></div></div></div>`).join('');
    return `<div class="scene"><h2 class="scene__title" data-speed="0.7"><a href="#preview-${n + 1}"><span>${e(LABELS[id])} — ${e(s.title)}</span></a></h2><div class="carousel">${cards}</div></div>`;
  }).join('\n');
}

function karussellPreviews(map) {
  return KARUSSELL_SERVICES.map((id, n) => {
    const s = map.get(id);
    const items = karussellFacts(s).map(([label, text], k) =>
      `<figure class="grid__item" role="img" aria-label="${e(label + ': ' + text)}"><div class="grid__item-image" ${art(text, label, s.color, n * 20 + k + 3)}></div><figcaption class="grid__item-caption"><h3>${e(label)}</h3></figcaption></figure>`).join('');
    return `<div class="preview" id="preview-${n + 1}"><header class="preview__header"><h2 class="preview__title"><span>${e(LABELS[id])} — ${e(s.title)}</span></h2><button aria-label="Schließen" class="preview__close">Schließen ×</button></header><div class="grid">${items}</div><nav class="tpl-preview-cta" aria-label="${e(LABELS[id])}: nächste Schritte"><a class="tpl-btn tpl-btn--primary" href="${CONTACT}">Projekt anfragen</a><a class="tpl-btn" href="${serviceHref(id)}">Leistungswelt ansehen</a></nav></div>`;
  }).join('\n');
}

function libraryCards(manifest) {
  const hrefs = { kinosaal: './kinosaal/', galerie: './galerie/', karussell: './karussell/' };
  return '<ul class="tpl-grid">' + manifest.templates.map((t) => `<li class="tpl-card"><div class="tpl-body"><p class="tpl-eyebrow">Profil ${e(t.profile)} · ${e(t.upstream.license)}</p><h3>${e(t.title)}</h3><p>${e(t.industry.join(', '))}</p><p class="tpl-note">Quelle: <a href="${e(t.upstream.repo)}" rel="noopener">${e(t.upstream.repo.replace('https://github.com/', ''))}</a> @ ${e(t.upstream.commit.slice(0, 7))} · Status: ${e(t.status)}</p><a href="${hrefs[t.id]}">Schablone öffnen</a></div></li>`).join('') + '</ul>';
}

export function renderSlots(html, id, content, manifest) {
  const map = validate(content);
  const services = [...map.values()];
  const slots = {
    'service-cards': () => serviceCards(services),
    'galerie-pictures': () => galeriePictures(services),
    'galerie-links': () => galerieLinks(services),
    'karussell-scenes': () => karussellScenes(map),
    'karussell-previews': () => karussellPreviews(map),
    'karussell-cards': () => serviceCards(KARUSSELL_SERVICES.map((k) => map.get(k))),
    'library-cards': () => libraryCards(manifest),
  };
  const out = html.replace(/<!--SLOT:([a-z-]+)-->/g, (all, name) => {
    if (!slots[name]) throw new Error(`Unknown slot ${name} in ${id}`);
    return slots[name]();
  });
  if (out.includes('<!--SLOT:')) throw new Error('Unfilled slot in ' + id);
  return out;
}
