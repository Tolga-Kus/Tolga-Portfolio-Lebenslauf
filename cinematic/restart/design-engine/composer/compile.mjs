// #745 P1 funnel compiler: brief JSON -> ordered section plan. The base template brings navigation, footer, fonts and
// runtime; every other section is chosen by its semantic role and ordered along the sales path. Roles the base
// template lacks are borrowed from the other templates, held together by the shared theme.
import { intakeProblem } from './intake.mjs';
import { offerProblem } from './offer.mjs';
import { branchContentProblem } from './branch-content.mjs';

export const FUNNEL = ['hook', 'haltung', 'leistungen', 'loesung', 'ablauf', 'beweis', 'team', 'standort', 'preise', 'risiko-umkehr', 'faq', 'inhalt', 'kontakt'];
export const BORROW = new Set(['beweis', 'ablauf', 'preise', 'risiko-umkehr', 'faq']);
const PER_ROLE = { leistungen: 2 };
const SKIP_BY_DEFAULT = new Set(['inhalt']);
// material flag false -> role dropped (no team photos, no real references, no published prices)
const MATERIAL = { team: 'team', references: 'beweis', prices: 'preise' };
// donor order when a role is borrowed: closest niches first (look and tone), then the rest in registry order
export const AFFINITY = {
  friseur: ['kreativagentur', 'designstudio', 'bau-handwerk'],
  'bau-handwerk': ['kanzlei', 'designstudio', 'saas'],
  kanzlei: ['bau-handwerk', 'saas', 'designstudio'],
  kreativagentur: ['designstudio', 'friseur', 'saas'],
  designstudio: ['kreativagentur', 'saas', 'friseur'],
  saas: ['designstudio', 'kanzlei', 'kreativagentur'],
  restaurant: ['friseur', 'nagelstudio', 'kreativagentur'],
  nagelstudio: ['friseur', 'podologie', 'designstudio'],
  logopaedie: ['podologie', 'fahrschule', 'kanzlei'],
  podologie: ['logopaedie', 'nagelstudio', 'kanzlei'],
  fahrschule: ['autopflege', 'logopaedie', 'bau-handwerk'],
  autopflege: ['fahrschule', 'bau-handwerk', 'restaurant'],
};
const FRAME = new Set(['navigation', 'footer']);
const MODES = new Set(['demo', 'live', 'angebot']);
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const fail = (msg) => {
  throw Error(`brief: ${msg}`);
};

export function validateBrief(brief, registry) {
  if (!brief || typeof brief !== 'object') fail('must be an object');
  if (!SLUG.test(brief.slug ?? '')) fail('slug must be kebab-case');
  if (!MODES.has(brief.mode)) fail('mode must be "demo", "live" or "angebot"');
  if (typeof brief.business?.name !== 'string' || !brief.business.name.trim()) fail('business.name is required');
  const ids = registry.templates.map((t) => t.id);
  if (brief.base !== undefined && !ids.includes(brief.base)) fail(`unknown base "${brief.base}" (${ids.join(', ')})`);
  if (brief.base === undefined && !registry.templates.some((t) => t.niche === brief.business.niche)) {
    fail(`no template for niche "${brief.business.niche}": set base (${ids.join(', ')})`);
  }
  if (brief.sections !== undefined && (!Array.isArray(brief.sections) || !brief.sections.every((s) => typeof s === 'string'))) fail('sections must be a list of "template#anchor"');
  for (const [k, v] of Object.entries(brief.material ?? {})) if (!(k in MATERIAL) || typeof v !== 'boolean') fail(`material.${k} must be one of ${Object.keys(MATERIAL).join(', ')} with true/false`);
  validateContent(brief);
  const contentProblem = branchContentProblem(brief);
  if (contentProblem) fail(contentProblem);
  if (brief.mode === 'angebot') {
    const problem = offerProblem(brief);
    if (problem) fail(problem);
  } else if (brief.offer !== undefined) fail('offer belongs to mode "angebot"');
  return brief;
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => typeof v === 'string' && v.trim() !== '';
const HTTPS = /^https:\/\/[^\s"'<>]+$/;
const FORM_ACTION = /^(?:https:\/\/[^\s"'<>]+|\/[^\s"'<>]*)$/;
const PHONE = /^\+?[\d ()/-]{5,24}$/;
const EMAIL = /^[^\s@"'<>]+@[^\s@"'<>]+\.[a-z]{2,}$/i;
const LANG = /^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/;
const THEME_KEYS = new Set(['paper', 'ink', 'accent']);
// own pictures are served by the site itself (no third-party request): a site path to a common image format
const MEDIA_PATH = /^\/[\w./-]+\.(?:avif|webp|jpe?g|png)$/i;

// Brief values end up in HTML attributes, links and the form target: only safe schemes and shapes pass.
function validateContent(brief) {
  if (brief.demoTexts !== undefined && typeof brief.demoTexts !== 'boolean') fail('demoTexts must be true or false');
  if (brief.demoTexts && brief.mode === 'live') fail('demoTexts (translated demo copy) can never go live');
  if (brief.lang !== undefined && !LANG.test(brief.lang)) fail('lang must be a language tag like "de" or "en-GB"');
  if (brief.theme !== undefined) {
    if (!isObject(brief.theme)) fail('theme must be an object');
    for (const [k, v] of Object.entries(brief.theme)) if (!THEME_KEYS.has(k) || typeof v !== 'string') fail(`theme.${k}: only paper, ink, accent as hex strings`);
  }
  if (brief.meta !== undefined) {
    if (!isObject(brief.meta)) fail('meta must be an object');
    for (const [k, v] of Object.entries(brief.meta)) if (!['title', 'description'].includes(k) || !text(v)) fail(`meta.${k}: only title, description as text`);
  }
  if (brief.texts !== undefined) {
    if (!isObject(brief.texts)) fail('texts must be an object of sections');
    for (const [key, slots] of Object.entries(brief.texts)) {
      if (!isObject(slots)) fail(`texts.${key} must map slots to text`);
      for (const [slot, v] of Object.entries(slots)) if (!/^[ta]\d+$/.test(slot) || !text(v)) fail(`texts.${key}.${slot} must be a non-empty text for slot tN or aN`);
    }
  }
  if (brief.media !== undefined) {
    if (!isObject(brief.media)) fail('media must be an object of sections');
    for (const [key, slots] of Object.entries(brief.media)) {
      if (!isObject(slots)) fail(`media.${key} must map slots iN to picture paths`);
      for (const [slot, v] of Object.entries(slots)) if (!/^i\d+$/.test(slot) || !MEDIA_PATH.test(v ?? '') || v.includes('..')) fail(`media.${key}.${slot} must be a site path to an .avif/.webp/.jpg/.png picture`);
    }
  }
  const c = brief.contact;
  if (c === undefined) return;
  if (!isObject(c)) fail('contact must be an object');
  for (const k of Object.keys(c)) if (!['phone', 'email', 'social', 'formAction', 'intake'].includes(k)) fail(`contact.${k} is unknown`);
  if (c.phone !== undefined && !PHONE.test(c.phone)) fail('contact.phone must contain only digits, spaces, + ( ) / -');
  if (c.email !== undefined && !EMAIL.test(c.email)) fail('contact.email is not an e-mail address');
  if (c.formAction !== undefined && !FORM_ACTION.test(c.formAction)) fail('contact.formAction must be an https URL or a site path');
  if (c.intake !== undefined) {
    if (c.formAction !== undefined) fail('contact: formAction or intake, not both');
    const problem = intakeProblem(c.intake);
    if (problem) fail(problem);
  }
  if (c.social !== undefined && (!Array.isArray(c.social) || !c.social.every((s) => isObject(s) && text(s.label) && HTTPS.test(s.url ?? '')))) fail('contact.social must be [{ label, url: https://… }]');
}

const sectionList = (registry) =>
  registry.templates.flatMap((t) => t.sections.filter((s) => s.anchor).map((s) => ({ template: t.id, anchor: s.anchor, id: s.id, role: s.role, key: `${t.id}#${s.anchor}` })));

export function matchBase(brief, registry) {
  return brief.base ?? registry.templates.find((t) => t.niche === brief.business.niche).id;
}

// Returns { base, sections: [{ template, anchor, id, role, key }] } in page order (navigation and footer excluded).
export function compile(brief, registry) {
  validateBrief(brief, registry);
  const base = matchBase(brief, registry);
  const all = sectionList(registry).filter((s) => !FRAME.has(s.role));
  const picked = brief.sections ? explicit(brief.sections, all, base) : automatic(brief, all, base, registry);
  const anchors = new Set(['nav', 'navigation', 'footer', 'main']);
  for (const s of picked) {
    if (anchors.has(s.anchor)) fail(`two sections use the anchor #${s.anchor} (${s.key})`);
    anchors.add(s.anchor);
  }
  if (!picked.some((s) => s.role === 'kontakt')) fail('a page needs a contact section');
  return { base, sections: picked };
}

function explicit(keys, all, base) {
  return keys.map((key) => {
    const s = all.find((x) => x.key === key);
    if (!s) fail(`unknown section "${key}"`);
    return s;
  });
}

function automatic(brief, all, base, registry) {
  const dropped = new Set(Object.entries(brief.material ?? {}).filter(([, v]) => v === false).map(([k]) => MATERIAL[k]));
  const niche = registry.templates.find((t) => t.id === base).niche;
  const near = (AFFINITY[niche] ?? []).flatMap((n) => registry.templates.filter((t) => t.niche === n).map((t) => t.id));
  const order = [...new Set([base, ...near, ...registry.templates.map((t) => t.id)])];
  const used = new Set();
  const picked = [];
  for (const role of FUNNEL) {
    if (dropped.has(role) || SKIP_BY_DEFAULT.has(role)) continue;
    let own = all.filter((s) => s.template === base && s.role === role);
    if (!own.length && BORROW.has(role)) {
      const donor = order.find((id) => all.some((s) => s.template === id && s.role === role && !used.has(s.anchor)));
      own = donor ? all.filter((s) => s.template === donor && s.role === role && !used.has(s.anchor)) : [];
    }
    for (const s of own.filter((x) => !used.has(x.anchor)).slice(0, PER_ROLE[role] ?? 1)) {
      used.add(s.anchor);
      picked.push(s);
    }
  }
  return picked;
}
