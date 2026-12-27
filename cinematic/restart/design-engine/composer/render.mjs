// #745 P1 static renderer: plan + brief -> one self-contained HTML page (no build step, no third-party request).
// Sections of the base template render as shipped; sections from other templates bring their own atoms and motion,
// scoped with @scope to their subtree, and take the shared theme and the base template's fonts.
import { compile } from './compile.mjs';
import { renderBranchContent } from './branch-content.mjs';
import { closeOf, decode, esc, keyframeNames, renameKeyframes, scopeLayers, takeKeyframes, textNodes } from './template.mjs';
import { INTAKE_CSS, copyFor, intakeScript, markForm, wireForms } from './intake.mjs';
import { offerParts } from './offer.mjs';
import { contrast, recolor, themeOf, validateTheme } from './theme.mjs';

const MOTION_MEDIA = ' media="(prefers-reduced-motion: no-preference) and (scripting: enabled)"';
const SCOPED_ATOMS = ['system', 'layout'];

export function render(brief, registry, templates, { assetBase = '../../' } = {}) {
  const plan = compile(brief, registry);
  const base = templates.get(plan.base);
  const theme = brief.theme ? validateTheme({ ...themeOf(base.colors), ...brief.theme }) : themeOf(base.colors);
  if (brief.branchContent) return renderBranchContent(brief, base, theme, head(base, brief, theme, []), assetBase, plan);
  const frame = { nav: anchorOf(base, 'navigation'), footer: anchorOf(base, 'footer') };
  const groups = groupByTemplate(plan, frame);
  const foreign = [...groups.keys()].filter((id) => id !== base.id);
  const pageAnchors = new Set(['main', ...[...groups.values()].flat()]);
  const slots = [];
  const photos = [];
  const problems = [];
  const fill = (tpl, anchor) => fillSection(tpl, anchor, { brief, registry, slots, photos, problems, pageAnchors, assetBase });
  const css = [
    ...baseCss(base, groups.get(base.id), foreign.flatMap((id) => groups.get(id)), theme),
    ...foreign.flatMap((id) => foreignCss(templates.get(id), groups.get(id), base, theme, assetBase)),
  ];
  const nav = fill(base, frame.nav);
  const main = plan.sections.map((s) => fill(templates.get(s.template), s.anchor)).join('\n');
  const footer = fill(base, frame.footer);
  const intake = [nav, main, footer].some((m) => m.includes('data-mos-intake='));
  const html = [
    head(base, brief, theme, foreign.map((id) => templates.get(id).notice)),
    css.join('\n'),
    intake ? INTAKE_CSS : '',
    '</head>',
    base.body,
    nav,
    `<main id="main">\n${main}\n</main>`,
    footer,
    base.runtime,
    intake ? intakeScript(copyFor(brief.lang)) : '',
    brief.mode === 'angebot' ? offerParts(brief) : '',
    '</body>\n</html>\n',
  ].filter(Boolean).join('\n').replaceAll('../../fonts/', `${assetBase}fonts/`);
  const demo = slots.filter((s) => s.demo);
  if (brief.mode === 'live' && (demo.length || problems.length)) {
    throw Error(`live page not ready: ${demo.length} demo texts left${problems.length ? '; ' + problems.join('; ') : ''}`);
  }
  return {
    html,
    report: {
      slug: brief.slug,
      mode: brief.mode,
      base: base.id,
      theme,
      sections: plan.sections.map((s) => ({ key: s.key, role: s.role })),
      ...(brief.mode === 'angebot' ? { offer: brief.offer } : {}),
      form: intake ? 'inquiry-intake' : brief.contact?.formAction ? 'action' : 'demo',
      texts: { total: slots.length, demo: demo.length },
      open: problems,
      warnings: contrast(theme.accent, theme.paper) < 3 ? [`accent on paper has contrast ${contrast(theme.accent, theme.paper).toFixed(2)} (< 3): use it for shapes, not for text`] : [],
      questionnaire: { ...questionnaire(plan, registry, groups, slots, problems), photos },
    },
  };
}

const anchorOf = (tpl, sectionId) => [...tpl.sections.values()].find((s) => s.id === sectionId).anchor;

function groupByTemplate(plan, frame) {
  const groups = new Map([[plan.base, [frame.nav, frame.footer]]]);
  for (const s of plan.sections) groups.set(s.template, [...(groups.get(s.template) ?? []), s.anchor]);
  return groups;
}

const style = (name, attrs, css) => `<style data-8b-part="${name}"${attrs}>${css}</style>`;
const idsIn = (css) => new Set([...css.matchAll(/#([a-z][\w-]*)/g)].map((m) => m[1]));

// Section and scene parts that belong to the given anchors, in source order.
function ownedParts(tpl, anchors) {
  return [...tpl.parts].filter(([name, part]) => {
    if (name.startsWith('section:')) return anchors.includes(name.slice(8));
    if (name.startsWith('scene:')) return [...idsIn(part.css)].some((id) => anchors.includes(id));
    return false;
  });
}

function baseCss(tpl, anchors, foreignAnchors, theme) {
  const donut = foreignAnchors.length ? `(:root) to (${foreignAnchors.map((a) => '#' + a).join(', ')})` : null;
  const colors = recolor(tpl.colors, theme);
  const out = [];
  for (const [name, part] of tpl.parts) {
    if (name.startsWith('section:') || name.startsWith('scene:')) continue;
    let css = part.css;
    if (name === 'tokens') css = css.replace(/(--color-\d+):\s*#[0-9a-f]{3,8}/gi, (_, k) => `${k}: ${colors[k]}`);
    if (donut && (SCOPED_ATOMS.includes(name) || name === 'motion')) css = scopeLayers(css, donut);
    if (name === 'motion') out.push(...ownedParts(tpl, anchors).filter(([n]) => n.startsWith('section:')).map(([n, p]) => style(n, p.attrs, p.css)));
    out.push(style(name, part.attrs, css));
  }
  out.push(...ownedParts(tpl, anchors).filter(([n]) => n.startsWith('scene:')).map(([n, p]) => style(n, p.attrs, p.css)));
  return out;
}

// A section from another template: its tokens (recoloured, fonts mapped onto the base template's fonts), atoms and
// motion scoped to its subtree, its keyframes renamed so they cannot collide with another template's.
function foreignCss(tpl, anchors, base, theme, assetBase) {
  const scope = `(${anchors.map((a) => '#' + a).join(', ')})`;
  const colors = recolor(tpl.colors, theme);
  const vars = { ...tpl.vars, ...colors, [tpl.fonts.body]: base.vars[base.fonts.body], [tpl.fonts.display]: base.vars[base.fonts.display] };
  const own = ownedParts(tpl, anchors);
  const pieces = [
    ['tokens', '', `\n@layer tokens {\n${anchors.map((a) => '#' + a).join(', ')} {\n${Object.entries(vars).map(([k, v]) => `  ${k}: ${v};`).join('\n')}\n}\n}\n`],
    ['base', '', `\n@layer base {\n${takeKeyframes(tpl.parts.get('base')?.css ?? '').blocks.join('\n')}\n${tpl.clipsX ? `${anchors.map((a) => '#' + a).join(', ')} { overflow-x: clip; }` : ''}\n}\n`],
    ...SCOPED_ATOMS.filter((n) => tpl.parts.has(n)).map((n) => [n, '', scopeLayers(tpl.parts.get(n).css, scope)]),
    ...own.filter(([n]) => n.startsWith('section:')).map(([n, p]) => [n, p.attrs, p.css]),
    ['motion', MOTION_MEDIA, scopeLayers(tpl.parts.get('motion')?.css ?? '', scope)],
    ...own.filter(([n]) => n.startsWith('scene:')).map(([n, p]) => [n, p.attrs, p.css]),
  ];
  const names = [...new Set(pieces.flatMap(([, , css]) => keyframeNames(css)))];
  return pieces.map(([n, attrs, css]) => style(`${tpl.id}:${n}`, attrs, imgPaths(renameKeyframes(css, names, `--${tpl.id}`), tpl.id, assetBase)));
}

const imgPaths = (text, tplId, assetBase) => text.replace(/(?<=["'\s(,])img\//g, `${assetBase}templates/${tplId}/img/`);

// Brief values go in through replacer functions: a "$1" or "$'" inside a title must stay literal text.
const literal = (value) => () => value;

function head(base, brief, theme, notices) {
  const title = esc(brief.meta?.title ?? `${brief.business.name} — Entwurf`);
  const description = esc(brief.meta?.description ?? '');
  let h = base.head
    .replace(/<html lang="[^"]*">/, literal(`<html lang="${esc(brief.lang ?? 'en')}">`))
    .replace(/<title>[\s\S]*?<\/title>/, literal(`<title>${title}</title>`))
    .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g, (_, open) => `${open}${description}"`)
    .replace(/(<meta property="og:title" content=")[^"]*"/, (_, open) => `${open}${title}"`)
    .replace(/<meta [^>]*data-8b-placeholder="og-image"[^>]*>\n?/, '')
    .replace(/(<link rel="icon" href=")[^"]*(" data-8b-placeholder="favicon">)/, (_, open, close) => open + favicon(brief.business.name, theme) + close);
  if (brief.mode !== 'live') h = h.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">');
  if (notices.length) h = h.replace(base.notice, literal([base.notice, ...notices.map((n) => n.replace('<!--', '<!-- Sections also from:'))].join('\n')));
  return h;
}

function favicon(name, theme) {
  const fg = contrast(theme.accent, theme.paper) >= contrast(theme.accent, theme.ink) ? theme.paper : theme.ink;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='${theme.accent}'/><text x='32' y='45' font-family='Arial,Helvetica,sans-serif' font-size='38' font-weight='700' text-anchor='middle' fill='${fg}'>${esc(name.trim()[0].toUpperCase())}</text></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/'/g, '%27');
}

function fillSection(tpl, anchor, ctx) {
  const key = `${tpl.id}#${anchor}`;
  let markup = tpl.sections.get(anchor).markup;
  markup = pruneLinks(markup, ctx.pageAnchors);
  markup = contacts(markup, ctx.brief, ctx.problems, key, ctx);
  markup = ownPhotos(markup, ctx.brief.media?.[key] ?? {}, ctx.photos, key);
  const brand = ctx.registry.templates.find((t) => t.id === tpl.id).name;
  const own = ctx.brief.texts?.[key] ?? {};
  const counters = { t: 0, a: 0 };
  // one slot per text node (tN) and per image description (aN); a value equal to the demo text is still demo
  const take = (kind, raw) => {
    const slot = `${kind}${++counters[kind]}`;
    const demo = decode(raw);
    const named = demo.toLowerCase() === brand.toLowerCase() ? ctx.brief.business.name : undefined;
    const given = own[slot] !== undefined && decode(own[slot]) !== demo ? own[slot] : named;
    // demoTexts: the brief's texts are translated demo copy, so the slot stays demo (questionnaire, live gate)
    ctx.slots.push({ key, slot, demo: given === undefined || (ctx.brief.demoTexts === true && given !== named), text: demo });
    return given;
  };
  const nodes = textNodes(markup);
  const out = nodes.map((node) => node.tag ?? node.text);
  nodes.forEach((node, i) => {
    if (node.tag !== undefined) {
      out[i] = attributes(node.tag, take, brand, ctx.brief.business.name);
      return;
    }
    if (!node.slot) return;
    const given = take('t', node.text);
    if (given === undefined) return;
    const [, lead, trail] = /^(\s*)[\s\S]*?(\s*)$/.exec(node.text);
    out[i] = lead + esc(given) + trail;
    // wordmarks size their letters from --len (the character count) on the element that holds the text
    out[i - 1] = out[i - 1].replace(/--len:\s*\d+/, `--len:${[...given].length}`);
  });
  markup = out.join('');
  const intake = ctx.brief.contact?.intake;
  if (intake) markup = wireForms(markup, { copy: copyFor(ctx.brief.lang), privacyUrl: intake.privacyUrl, problems: ctx.problems, key });
  if (ctx.brief.mode === 'angebot' && ctx.brief.lang === 'de' && intake) markup = germanOfferSection(markup, key, ctx.brief);
  for (const slot of Object.keys(own)) if (!ctx.slots.some((s) => s.key === key && s.slot === slot)) throw Error(`brief: ${key} has no slot ${slot}`);
  const photos = (markup.match(/<img\b[^>]*\ssrc="img\//g) ?? []).length;
  if (photos) ctx.problems.push(`${key}: ${photos} template photos (own pictures needed)`);
  return imgPaths(markup, tpl.id, ctx.assetBase);
}

// alt text is a slot (it describes a demo photo); aria-label and title only carry the template's name.
function attributes(tag, take, brand, name) {
  if (tag.startsWith('<!--') || tag.startsWith('</')) return tag;
  const brandWord = new RegExp(`\\b${brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
  return tag
    .replace(/(\salt=")([^"]+)"/, (all, open, raw) => {
      const given = take('a', raw);
      return given === undefined ? all : `${open}${esc(given)}"`;
    })
    .replace(/(\s(?:aria-label|title)=")([^"]*)"/g, (_, open, raw) => `${open}${raw.replace(brandWord, () => esc(name))}"`);
}

// Links to sections the page does not contain are removed (with their list item), so no nav entry points nowhere.
function pruneLinks(markup, anchors) {
  return markup.replace(/(<li>\s*)?<a\b[^>]*href="#([\w-]+)"[^>]*>[\s\S]*?<\/a>(\s*<\/li>)?\s*/g, (all, li, target, end) => {
    if (anchors.has(target) || Boolean(li) !== Boolean(end)) return all;
    return '';
  });
}

// Template photos (<img src="img/…">) are slots iN in source order; brief.media puts the business's own pictures in.
// Every slot is listed in the questionnaire (for picture briefings); one still showing a template photo blocks live.
function ownPhotos(markup, media, photos, key) {
  let n = 0;
  const out = markup.replace(/<img\b[^>]*\ssrc="(img\/[^"]+)"[^>]*>/g, (tag, src) => {
    const slot = `i${++n}`;
    photos.push({ section: key, slot, demo: src, own: media[slot] ?? null });
    return media[slot] ? tag.replace(/\ssrc="[^"]*"/, () => ` src="${esc(media[slot])}"`).replace(/\ssrcset="[^"]*"/, '') : tag;
  });
  for (const slot of Object.keys(media)) if (!photos.some((p) => p.section === key && p.slot === slot)) throw Error(`brief: ${key} has no photo slot ${slot}`);
  return out;
}

// data-8b-placeholder phone / email / social / form -> the brief's contact data. Missing data stays demo in demo
// mode and becomes an open item (which blocks a live page). contact.intake wires the forms to MASCHINE OS.
const INTAKE_ANCHOR = 'mos-anfrage';
// the first intake form of a page (sections are wired one by one) carries the anchor the contact links point to
const anchored = new WeakSet();
function contacts(markup, brief, problems, key, page = {}) {
  const contact = brief.contact ?? {};
  const offerHint = contact.intake?.offerHint ?? `${brief.mode === 'angebot' ? 'angebot' : 'site'}:${brief.slug}`.slice(0, 80);
  const need = (what) => problems.includes(`${key}: ${what} missing`) || problems.push(`${key}: ${what} missing`);
  const setAttr = (tag, attr, value) => {
    const safe = esc(value);
    const re = new RegExp(`\\s${attr}="[^"]*"`);
    return re.test(tag) ? tag.replace(re, () => ` ${attr}="${safe}"`) : tag.replace(/^<(\w+)/, (open) => `${open} ${attr}="${safe}"`);
  };
  let social = 0;
  // An intake page without own phone / e-mail never keeps a template's demo contact: those links lead to the form.
  const formId = contact.intake ? INTAKE_ANCHOR : null;
  let out = markup.replace(/<(a|form)\b[^>]*data-8b-placeholder="(phone|email|social|form)"[^>]*>/g, (tag, el, kind) => {
    if (kind === 'form' && contact.intake) {
      const marked = markForm(tag, contact.intake, offerHint);
      if (anchored.has(page) || /\sid="/.test(marked)) return marked;
      anchored.add(page);
      return setAttr(marked, 'id', INTAKE_ANCHOR);
    }
    if (kind === 'form') return contact.formAction ? setAttr(tag, 'action', contact.formAction) : (need('contact.formAction'), tag);
    if (kind === 'social') {
      if (!contact.social?.length) return need('contact.social'), tag;
      const s = contact.social[social++];
      return s ? setAttr(setAttr(tag, 'href', s.url), 'data-label', s.label) : tag.replace('<a', '<a data-drop');
    }
    const value = contact[kind];
    if (!value && formId) return setAttr(setAttr(tag, 'href', `#${formId}`), 'data-value', copyFor(brief.lang).ask);
    if (!value) return need(`contact.${kind}`), tag;
    const href = kind === 'phone' ? `tel:${value.replace(/[^\d+]/g, '')}` : `mailto:${value}`;
    return setAttr(setAttr(tag, 'href', href), 'data-value', value);
  });
  if (formId) {
    // the templates' own demo tel: / mailto: links (not placeholders) — never left on an intake page
    const own = new Set([contact.phone && `tel:${contact.phone.replace(/[^\d+]/g, '')}`, contact.email && `mailto:${contact.email}`].filter(Boolean));
    const ask = esc(copyFor(brief.lang).ask);
    out = out.replace(/<a\b[^>]*\shref="((?:tel|mailto):[^"]*)"[^>]*>/g, (tag, href) => (own.has(href) ? tag : setAttr(tag, 'href', `#${formId}`)));
    out = out.replace(new RegExp(`(<a\\b[^>]*\\shref="#${formId}"[^>]*>)([\\s\\S]*?)(</a>)`, 'g'), (m, open, inner, close) => (/[\d@]/.test(inner.replace(/<[^>]*>/g, '')) ? `${open}${ask}${close}` : m));
  }
  out = out.replace(/(<a\b[^>]*data-value="([^"]*)"[^>]*>)[^<]*(<\/a>)/g, '$1$2$3');
  out = out.replace(/(<a\b[^>]*data-label="([^"]*)"[^>]*>)[^<]+(<\/a>)/g, '$1$2$3');
  for (let at; (at = out.indexOf('<a data-drop')) >= 0; ) out = out.slice(0, at) + out.slice(closeOf(out, at, 'a'));
  return out;
}

export function questionnaire(plan, registry, groups, slots, problems) {
  const facts = [...groups].flatMap(([id, anchors]) => {
    const t = registry.templates.find((x) => x.id === id);
    const here = new Set(t.sections.filter((s) => anchors.includes(s.anchor)).flatMap((s) => [s.id, s.anchor]));
    return t.facts.filter((f) => !f.scope.length || f.scope.some((s) => here.has(s))).map((f) => ({ template: id, topic: f.topic, sections: f.scope }));
  });
  return {
    facts,
    texts: slots.filter((s) => s.demo).map(({ key, slot, text }) => ({ section: key, slot, demo: text })),
    open: problems,
  };
}

export { decode };

// Only after assigning the licensed template's slots. Keep author-supplied values, consent,
// intake endpoint and credit intact. Never fill gaps with invented contact or timing claims.
function germanOfferSection(markup, key, brief) {
  let out = markup;
  if (!brief.contact.social?.length) {
    out = out.replace(/<a\b[^>]*(?:data-8b-placeholder="social"|href="https:\/\/(?:www\.)?(?:instagram|tiktok)\.com\/?")[^>]*>[\s\S]*?<\/a>/gi, '');
  }
  if (key === 'murmur#contact') {
    out = out.replace(/<div><dt>(?:Adresse|Zeiten)<\/dt><dd>Noch offen<\/dd><\/div>/g, '')
      .replace(/<label\b[^>]*>[^<]*<input\b[^>]*name="shop"[^>]*><\/label>/g, '')
      .replace('>Your name<input', '>Name<input').replace('>Email<input', '>E-Mail<input')
      .replace('>Message<textarea', '>Nachricht<textarea').replace('>Send it</button>', '>Anfrage senden</button>')
      .replace(/(class="m-text contact__done"[^>]*>)[^<]*/, '$1')
      .replace(/(class="m-text-3 contact__error"[^>]*>)[^<]*/, '$1Bitte Name und E-Mail prüfen.');
  }
  if (key === 'murmur#faq') {
    out = out.replace(/<details class="faq__item">[\s\S]*?<\/details>/g, item =>
      item.includes('>Weitere Frage offen<') && item.includes('>Noch offen<') ? '' : item)
      .replace(/>Offene Fragen klären (<a [^>]+>Anfrage senden<\/a>) vor der Freigabe\.</, '>Noch Fragen? $1<');
  }
  if (key === 'murmur#sources') {
    out = out.replace('>Ihre Vorteile</h2>', '>Vorteile</h2>')
      .replace(/<li class="sources__col"[^>]*>[\s\S]*?<\/li>/g, item =>
        item.includes('sources__text">Noch offen<') ? '' : item.replace(/<p class="m-text-3 sources__heard">Entwurf<\/p>/, ''));
  }
  if (key === 'onda#method') {
    out = out.replace(/<li class="step">[\s\S]*?<\/li>/g, item => item.includes('step__text">Noch offen<') ? '' : item);
  }
  return out;
}
