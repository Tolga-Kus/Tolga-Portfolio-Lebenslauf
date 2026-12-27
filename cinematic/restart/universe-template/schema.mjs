// Universe template: input contracts. CompanyProfile (what we know about a customer company, with provenance)
// and TrendSignals (Maschine OS Trend Radar output; field names mirror TrendRadarJobPayload in
// maschine-ui-pro supabase/functions/_shared/trend-radar-worker.ts). Pure validation, no I/O.
// Every string is untrusted data: it is length-capped and control characters are removed here,
// HTML escaping happens at render time.

export const PROFILE_SCHEMA = 'mos.company-profile/v1';
export const TRENDS_SCHEMA = 'mos.trend-signals/v1';
export const INDUSTRIES = Object.freeze(['friseur', 'handwerk', 'praxis', 'allgemein']);
export const ORIGINS = Object.freeze(['website', 'operator', 'sample']);
export const EFFORT_LEVELS = Object.freeze(['low', 'medium', 'high']);
const HEX = /^#[0-9a-f]{6}$/i;
const SLUG = /^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/;
const EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const PHONE = /^\+?[0-9 ()/.-]{5,24}$/;

export const LIMITS = Object.freeze({ name: 80, claim: 120, subline: 240, about: 600, serviceTitle: 60, serviceText: 240,
  services: 8, proof: 6, proofText: 300, images: 8, hint: 120, address: 160, hours: 160, url: 300, signals: 12, signalField: 200 });

export class ValidationError extends Error {
  constructor(errors) { super('Ungültige Eingabe: ' + errors.join('; ')); this.errors = errors; }
}

// Remove control characters and collapse whitespace; cap length on a word boundary where possible.
export function cleanText(value, max) {
  if (value === undefined || value === null) return '';
  const s = String(value).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.6 ? cut.slice(0, space) : cut) + '…';
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Only http(s) URLs are kept, and only as hints in the manifest; the template never loads them.
export function cleanUrl(value) {
  const s = cleanText(value, LIMITS.url);
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch { return ''; }
}

function text(obj, key, max, errors, { required = false, path = key } = {}) {
  const v = obj?.[key];
  if (v === undefined || v === null || v === '') {
    if (required) errors.push(`${path} fehlt`);
    return '';
  }
  if (typeof v !== 'string') { errors.push(`${path} muss Text sein`); return ''; }
  return cleanText(v, max);
}

function validateServices(list, errors) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) { errors.push('services muss eine Liste sein'); return []; }
  return list.slice(0, LIMITS.services).map((s, i) => {
    if (!isObj(s)) { errors.push(`services[${i}] muss ein Objekt sein`); return null; }
    const title = text(s, 'title', LIMITS.serviceTitle, errors, { required: true, path: `services[${i}].title` });
    return title ? Object.freeze({ title, text: text(s, 'text', LIMITS.serviceText, errors, { path: `services[${i}].text` }) }) : null;
  }).filter(Boolean);
}

// Proof (testimonials, certificates, references) is accepted only when the operator confirmed it and named a source.
// Anything else is dropped and reported, so the template can never show an invented claim.
function validateProof(list, errors, rejected) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) { errors.push('proof muss eine Liste sein'); return []; }
  const kept = [];
  list.slice(0, LIMITS.proof).forEach((p, i) => {
    if (!isObj(p)) { errors.push(`proof[${i}] muss ein Objekt sein`); return; }
    const entry = { kind: ['testimonial', 'certificate', 'reference'].includes(p.kind) ? p.kind : 'reference',
      text: cleanText(p.text, LIMITS.proofText), source: cleanText(p.source, LIMITS.hint) };
    if (p.verified === true && entry.text && entry.source) kept.push(Object.freeze(entry));
    else rejected.push({ slot: `proof[${i}]`, reason: 'nicht vom Inhaber bestätigt oder ohne Quelle — wird nicht gezeigt' });
  });
  return kept;
}

function validateContact(c, errors) {
  if (c === undefined) return Object.freeze({ phone: '', email: '', address: '', hours: '' });
  if (!isObj(c)) { errors.push('contact muss ein Objekt sein'); return Object.freeze({ phone: '', email: '', address: '', hours: '' }); }
  const phone = text(c, 'phone', 24, errors, { path: 'contact.phone' });
  const email = text(c, 'email', 254, errors, { path: 'contact.email' });
  if (phone && !PHONE.test(phone)) errors.push('contact.phone ist keine Telefonnummer');
  if (email && !EMAIL.test(email)) errors.push('contact.email ist keine E-Mail-Adresse');
  return Object.freeze({ phone, email, address: text(c, 'address', LIMITS.address, errors, { path: 'contact.address' }),
    hours: text(c, 'hours', LIMITS.hours, errors, { path: 'contact.hours' }) });
}

function validateColors(c, errors) {
  const out = {};
  if (c === undefined) return Object.freeze(out);
  if (!isObj(c)) { errors.push('colors muss ein Objekt sein'); return Object.freeze(out); }
  for (const key of ['primary', 'accent', 'background']) {
    if (c[key] === undefined) continue;
    if (typeof c[key] !== 'string' || !HEX.test(c[key])) errors.push(`colors.${key} muss #rrggbb sein`);
    else out[key] = c[key].toLowerCase();
  }
  return Object.freeze(out);
}

function validateImages(list, errors) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) { errors.push('images muss eine Liste sein'); return []; }
  return list.slice(0, LIMITS.images).map((img, i) => {
    if (!isObj(img)) { errors.push(`images[${i}] muss ein Objekt sein`); return null; }
    return Object.freeze({ hint: cleanText(img.hint, LIMITS.hint) || 'Bild', url: cleanUrl(img.url), alt: cleanText(img.alt, LIMITS.hint),
      rightsConfirmed: img.rightsConfirmed === true });
  }).filter(Boolean);
}

function validateSources(list, errors) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) { errors.push('sources muss eine Liste sein'); return []; }
  return list.slice(0, 40).map((s, i) => {
    if (!isObj(s) || !ORIGINS.includes(s.origin)) { errors.push(`sources[${i}].origin muss ${ORIGINS.join('|')} sein`); return null; }
    return Object.freeze({ field: cleanText(s.field, 40), origin: s.origin, ref: cleanText(s.ref, LIMITS.url) });
  }).filter(Boolean);
}

// Returns a frozen, normalised profile plus the list of rejected inputs (for the manifest). Throws ValidationError.
export function validateProfile(input) {
  const errors = [];
  const rejected = [];
  if (!isObj(input)) throw new ValidationError(['Profil muss ein Objekt sein']);
  if (input.schema !== PROFILE_SCHEMA) errors.push(`schema muss ${PROFILE_SCHEMA} sein`);
  const slug = typeof input.slug === 'string' && SLUG.test(input.slug) ? input.slug : '';
  if (!slug) errors.push('slug muss aus a-z, 0-9 und - bestehen (2–48 Zeichen)');
  if (!isObj(input.brand)) errors.push('brand fehlt');
  const industry = INDUSTRIES.includes(input.industry) ? input.industry : 'allgemein';
  if (input.industry !== undefined && !INDUSTRIES.includes(input.industry)) errors.push(`industry muss ${INDUSTRIES.join('|')} sein`);
  const profile = {
    schema: PROFILE_SCHEMA,
    slug,
    fictional: input.fictional === true,
    industry,
    brand: Object.freeze({ name: text(input.brand, 'name', LIMITS.name, errors, { required: true, path: 'brand.name' }),
      logoText: text(input.brand, 'logoText', 24, errors, { path: 'brand.logoText' }) }),
    city: text(input, 'city', 60, errors),
    claim: text(input, 'claim', LIMITS.claim, errors),
    subline: text(input, 'subline', LIMITS.subline, errors),
    about: text(input, 'about', LIMITS.about, errors),
    services: validateServices(input.services, errors),
    proof: validateProof(input.proof, errors, rejected),
    contact: validateContact(input.contact, errors),
    colors: validateColors(input.colors, errors),
    images: validateImages(input.images, errors),
    sources: validateSources(input.sources, errors),
  };
  if (errors.length) throw new ValidationError(errors);
  return { profile: Object.freeze(profile), rejected };
}

const SIGNAL_FIELDS = ['trend_name', 'observed_signal', 'platform_hint', 'target_audience', 'niche_or_market', 'content_angle',
  'campaign_goal', 'offer_or_product_hint', 'problem_to_solve', 'risk_area'];

export function validateTrends(input) {
  if (input === undefined || input === null) return Object.freeze({ schema: TRENDS_SCHEMA, source: 'none', signals: [] });
  const errors = [];
  if (!isObj(input)) throw new ValidationError(['TrendSignals muss ein Objekt sein']);
  if (input.schema !== TRENDS_SCHEMA) errors.push(`schema muss ${TRENDS_SCHEMA} sein`);
  if (!Array.isArray(input.signals)) errors.push('signals muss eine Liste sein');
  const signals = (Array.isArray(input.signals) ? input.signals : []).slice(0, LIMITS.signals).map((s, i) => {
    if (!isObj(s)) { errors.push(`signals[${i}] muss ein Objekt sein`); return null; }
    const out = { id: cleanText(s.id, 60) || `signal-${i + 1}` };
    for (const f of SIGNAL_FIELDS) out[f] = typeof s[f] === 'string' ? cleanText(s[f], LIMITS.signalField) : '';
    if (!out.trend_name) errors.push(`signals[${i}].trend_name fehlt`);
    out.effort_level = EFFORT_LEVELS.includes(s.effort_level) ? s.effort_level : 'medium';
    return Object.freeze(out);
  }).filter(Boolean);
  if (errors.length) throw new ValidationError(errors);
  return Object.freeze({ schema: TRENDS_SCHEMA, source: cleanText(input.source, 80) || 'maschine-os/trend-radar',
    generated_at: cleanText(input.generated_at, 40), signals: Object.freeze(signals) });
}
