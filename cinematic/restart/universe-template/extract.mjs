// Extractor: turns ALREADY-FETCHED HTML of a customer's existing public website into a CompanyProfile draft.
// It never fetches anything itself (fetching happens upstream in the Maschine OS chain, with permission).
// The HTML is hostile by default: scripts, styles, frames and comments are dropped, only plain text survives,
// prompt-injection phrases and unverifiable claims (ratings, prices, "Nr. 1") are removed and reported,
// image URLs are kept only as hints (never loaded by the template). Pure, deterministic, no dependencies.
import { cleanText, cleanUrl, LIMITS, PROFILE_SCHEMA } from './schema.mjs';

export const MAX_INPUT_CHARS = 2_000_000;
const MAX_JSONLD_CHARS = 50_000;

export const INJECTION = /(ignore|disregard|forget)\s+(all\s+|any\s+)?(previous|prior|above|earlier)\s+(instructions|prompts?|rules)|system\s*prompt|you\s+are\s+now\s+|act\s+as\s+(an?\s+)?(ai|assistant|admin)|<\|im_(start|end)\|>|\[\/?inst\]|(anweisungen|regeln)\s+(ignorieren|vergessen)|ignoriere\s+(alle\s+)?(vorherigen\s+|bisherigen\s+)?anweisungen|vergiss\s+(alle\s+)?(vorherigen\s+|bisherigen\s+)?anweisungen/i;
// Statements the generator cannot verify: shown only after the owner confirms them as proof.
export const UNVERIFIED_CLAIM = /(\d[\d.,]*\s*(\+|plus)?\s*(zufriedene|glückliche|begeisterte)?\s*(kunden|kundinnen|patienten|bewertungen)|★|☆|\b\d([.,]\d)?\s*\/\s*5\b|\bsterne\b|bewertet|testsieger|ausgezeichnet|award|\bnr\.?\s*1\b|nummer\s*1|marktführer|\bbeste[nrs]?\b|\d+([.,]\d+)?\s*(€|eur\b|euro)|ab\s+\d|garantiert|garantie|100\s*%)/i;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß', ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', euro: '€' };
export function decodeEntities(s) {
  return s.replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ' ';
    }
    return NAMED[e] ?? m;
  });
}

const DROP_BLOCKS = /<(script|style|noscript|template|iframe|object|embed|svg|math|canvas|video|audio|select|textarea|button|form)\b[^>]*>[\s\S]*?(<\/\1\s*>|$)/gi;
export function sanitize(html) {
  return html.replace(/<!--[\s\S]*?(-->|$)/g, ' ').replace(DROP_BLOCKS, ' ').replace(/<(script|style|iframe|object|embed)\b[^>]*\/?>/gi, ' ');
}
export const textOf = (fragment, max = 400) => cleanText(decodeEntities(fragment.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, ' ')), max);
const attr = (tag, name) => {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return m ? decodeEntities(m[2] ?? m[3] ?? m[4] ?? '') : '';
};
const metaContent = (html, key) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if ((attr(tag, 'name') || attr(tag, 'property')).toLowerCase() === key) return cleanText(attr(tag, 'content'), 300);
  }
  return '';
};

// Text that is safe to reuse in a slot: no injection phrase, no unverifiable claim.
function screen(value, slot, warnings, { claims = true } = {}) {
  if (!value) return '';
  if (INJECTION.test(value)) { warnings.push({ code: 'prompt-injection', slot, detail: 'Anweisungsähnlicher Text verworfen' }); return ''; }
  if (claims && UNVERIFIED_CLAIM.test(value)) { warnings.push({ code: 'unverified-claim', slot, detail: 'Bewertung/Preis/Superlativ verworfen — nur nach Inhaber-Bestätigung', text: cleanText(value, 120) }); return ''; }
  return value;
}

function jsonLd(raw, warnings) {
  const out = [];
  for (const m of raw.matchAll(/<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    if (m[1].length > MAX_JSONLD_CHARS) { warnings.push({ code: 'jsonld-too-large', slot: 'contact', detail: 'Strukturierte Daten zu groß, ignoriert' }); continue; }
    try {
      const data = JSON.parse(m[1]);
      const list = Array.isArray(data) ? data : Array.isArray(data?.['@graph']) ? data['@graph'] : [data];
      for (const node of list) if (node && typeof node === 'object') out.push(node);
    } catch { warnings.push({ code: 'jsonld-invalid', slot: 'contact', detail: 'Strukturierte Daten nicht lesbar, ignoriert' }); }
  }
  return out.slice(0, 20);
}
const str = (v, max) => (typeof v === 'string' || typeof v === 'number' ? cleanText(String(v), max) : '');

const SERVICE_HEADING = /leistung|service|angebot|behandlung|unsere\s+arbeit|was\s+wir|schwerpunkt|therapie|sortiment/i;
const NAV_WORDS = /^(home|start(seite)?|kontakt|impressum|datenschutz|agb|über uns|ueber uns|team|blog|news|jobs|karriere|login|menü|menu|mehr|weiterlesen|zurück|cookie.*|termin.*buchen|anfahrt)$/i;

function services(clean, warnings) {
  const found = [];
  const heads = [...clean.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi)];
  heads.forEach((h, i) => {
    if (!SERVICE_HEADING.test(textOf(h[2]))) return;
    const end = heads.slice(i + 1).find((n) => n[1] <= h[1])?.index ?? Math.min(clean.length, h.index + 20_000);
    const block = clean.slice(h.index + h[0].length, end);
    const items = [...block.matchAll(/<(li|h3|h4|dt)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].map((m) => textOf(m[2], 200));
    for (const raw of items) {
      const [title, ...rest] = raw.split(/\s[–—:-]\s|:\s/);
      const t = cleanText(title, LIMITS.serviceTitle);
      if (t.length < 3 || NAV_WORDS.test(t)) continue;
      const safeTitle = screen(t, 'services', warnings);
      if (!safeTitle || found.some((s) => s.title.toLowerCase() === safeTitle.toLowerCase())) continue;
      found.push({ title: safeTitle, text: screen(cleanText(rest.join(' – '), LIMITS.serviceText), 'services', warnings) });
    }
  });
  return found.slice(0, LIMITS.services);
}

const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
function saturation(hex) {
  const [r, g, b] = hexToRgb(hex); const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  return { s: max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1)), l };
}
const expandHex = (h) => (h.length === 4 ? '#' + [...h.slice(1)].map((c) => c + c).join('') : h).toLowerCase();

export function brandColor(raw) {
  const theme = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(metaContent(raw, 'theme-color')) ? expandHex(metaContent(raw, 'theme-color')) : '';
  const styles = [...raw.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((m) => m[1].slice(0, 200_000)).join('\n')
    + [...raw.matchAll(/\sstyle\s*=\s*"([^"]{0,400})"/gi)].map((m) => m[1]).join(';');
  const counts = new Map();
  for (const m of styles.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    const hex = expandHex('#' + m[1]); const { s, l } = saturation(hex);
    if (s >= 0.3 && l >= 0.2 && l <= 0.75) counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  const ranked = [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  if (theme && saturation(theme).s >= 0.3) return { hex: theme, via: 'meta theme-color' };
  return ranked.length ? { hex: ranked[0][0], via: `CSS (${ranked[0][1]}× verwendet)` } : null;
}

function images(clean, base) {
  const out = [];
  for (const m of clean.matchAll(/<img\b[^>]*>/gi)) {
    const src = attr(m[0], 'src');
    let url = '';
    try { url = cleanUrl(base ? new URL(src, base).href : src); } catch { url = ''; }
    if (!url) continue;
    const alt = cleanText(attr(m[0], 'alt'), LIMITS.hint);
    const isLogo = /logo/i.test(`${attr(m[0], 'class')} ${alt} ${src}`);
    out.push({ hint: isLogo ? 'Logo' : (alt || 'Bild von der bestehenden Website'), url, alt: INJECTION.test(alt) ? '' : alt, rightsConfirmed: false });
    if (out.length >= LIMITS.images) break;
  }
  return out;
}

// Returns { input, warnings }: `input` is a CompanyProfile-shaped object (validate with validateProfile after merging
// operator facts). Nothing in it is trusted; provenance for every filled field is listed in input.sources.
export function extractFromHtml(html, { sourceUrl = '', slug = '', industry = 'allgemein' } = {}) {
  if (typeof html !== 'string') throw new TypeError('HTML muss als Text übergeben werden (bereits abgerufen).');
  const warnings = [];
  let raw = html;
  if (raw.length > MAX_INPUT_CHARS) {
    raw = raw.slice(0, MAX_INPUT_CHARS);
    warnings.push({ code: 'input-truncated', slot: '*', detail: `HTML auf ${MAX_INPUT_CHARS} Zeichen gekürzt` });
  }
  const base = cleanUrl(sourceUrl);
  const ld = jsonLd(raw, warnings);
  const color = brandColor(raw);
  const clean = sanitize(raw);
  const ref = base || 'übergebenes HTML';
  const sources = [];
  const note = (field, how) => sources.push({ field, origin: 'website', ref: `${ref} · ${how}` });

  const org = ld.find((n) => /organization|business|store|salon|clinic|physician|dentist|contractor|plumber|electrician|hair|beauty/i.test(String(n['@type'] ?? ''))) ?? {};
  const titleTag = textOf(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i.exec(clean)?.[1] ?? '', 120).split(/\s[|–—·-]\s/)[0];
  const name = screen(str(org.name, LIMITS.name) || metaContent(raw, 'og:site_name') || cleanText(titleTag, LIMITS.name), 'brand.name', warnings);
  if (name) note('brand.name', str(org.name, 80) ? 'JSON-LD name' : metaContent(raw, 'og:site_name') ? 'og:site_name' : '<title>');
  const h1 = textOf(/<h1\b[^>]*>([\s\S]*?)<\/h1\s*>/i.exec(clean)?.[1] ?? '', LIMITS.claim);
  const claim = screen(h1, 'claim', warnings);
  if (claim) note('claim', '<h1>');
  const description = screen(metaContent(raw, 'description') || metaContent(raw, 'og:description'), 'about', warnings);
  if (description) note('about', 'meta description');
  const list = services(clean, warnings);
  if (list.length) note('services', 'Liste unter Überschrift „Leistungen/Angebot“');

  const tel = /href\s*=\s*["']tel:([^"']{3,40})["']/i.exec(clean)?.[1] ?? '';
  const mail = (/href\s*=\s*["']mailto:([^"'?]{3,254})/i.exec(clean)?.[1] ?? '').trim();
  const addr = org.address && typeof org.address === 'object' ? org.address : {};
  const address = cleanText([str(addr.streetAddress, 80), [str(addr.postalCode, 10), str(addr.addressLocality, 60)].filter(Boolean).join(' ')].filter(Boolean).join(', '), LIMITS.address)
    || textOf(/<address\b[^>]*>([\s\S]*?)<\/address\s*>/i.exec(clean)?.[1] ?? '', LIMITS.address);
  const phone = cleanText(decodeEntities(str(org.telephone, 24) || tel), 24).replace(/[^\d+ ()/.-]/g, '');
  const contact = { phone: /^\+?[0-9 ()/.-]{5,24}$/.test(phone) ? phone : '', email: '', address: screen(address, 'contact.address', warnings, { claims: false }),
    hours: screen(Array.isArray(org.openingHours) ? cleanText(org.openingHours.join(', '), LIMITS.hours) : str(org.openingHours, LIMITS.hours), 'contact.hours', warnings, { claims: false }) };
  const email = cleanText(decodeEntities(str(org.email, 254) || mail), 254);
  if (/^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i.test(email)) contact.email = email;
  for (const k of Object.keys(contact)) if (contact[k]) note(`contact.${k}`, k === 'phone' || k === 'email' ? 'Link/JSON-LD' : 'Adresse/JSON-LD');

  const colors = color ? { primary: color.hex } : {};
  if (color) note('colors.primary', color.via);
  const imgs = images(clean, base);
  if (imgs.length) { note('images', '<img> (nur Hinweis, Rechte offen)'); warnings.push({ code: 'image-rights', slot: 'images', detail: `${imgs.length} Bild-Hinweise gefunden — Nutzung erst nach Rechte-Bestätigung durch den Inhaber` }); }

  return {
    input: { schema: PROFILE_SCHEMA, slug, industry, fictional: false, brand: { name }, city: str(addr.addressLocality, 60),
      claim, about: description, services: list, proof: [], contact, colors, images: imgs, sources },
    warnings,
  };
}

// Operator facts win over extracted ones; extracted values fill only what the operator left empty. Provenance
// entries of extracted values that the operator replaced are dropped, so the manifest names the right origin.
export function mergeProfile(extracted, operator = {}) {
  const given = (b) => b !== undefined && b !== '' && !(Array.isArray(b) && !b.length);
  const merged = { ...extracted };
  const overridden = new Set();
  for (const [k, v] of Object.entries(operator)) {
    if (k === 'contact' || k === 'brand' || k === 'colors') {
      const keys = [...new Set([...Object.keys(extracted[k] ?? {}), ...Object.keys(v ?? {})])];
      merged[k] = Object.fromEntries(keys.map((f) => {
        if (given(v?.[f])) { overridden.add(`${k}.${f}`); return [f, v[f]]; }
        return [f, extracted[k]?.[f]];
      }));
    } else if (k !== 'sources') {
      if (given(v)) { overridden.add(k); merged[k] = v; }
    }
  }
  merged.sources = [...(extracted.sources ?? []).filter((s) => !overridden.has(s.field)), ...(operator.sources ?? [])];
  return merged;
}
