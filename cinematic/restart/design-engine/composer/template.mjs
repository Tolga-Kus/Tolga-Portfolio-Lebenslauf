// #745 P1: splits one vendored 8b template into the pieces the static renderer recombines, and scopes CSS so parts
// of several templates can share one page. All 8b templates use the same part names (data-8b-part), the same layer
// order and the same runtime script; section and scene CSS is already keyed to the section's id.
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

export function parseTemplate(id, html) {
  const parts = new Map();
  for (const m of html.matchAll(/<style data-8b-part="([^"]+)"([^>]*)>([\s\S]*?)<\/style>/g)) parts.set(m[1], { attrs: m[2], css: m[3] });
  const firstPart = html.indexOf('<style data-8b-part="layers"');
  const runtime = /<script data-8b-part="8b">[\s\S]*?<\/script>/.exec(html)?.[0];
  const body = /<body[^>]*>/.exec(html)?.[0];
  if (firstPart < 0 || !runtime || !body) throw Error(`${id}: not an 8b template (parts, runtime or body missing)`);
  const tokens = parts.get('tokens')?.css ?? '';
  const vars = Object.fromEntries([...tokens.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
  const colors = Object.fromEntries(Object.entries(vars).filter(([k]) => /^--color-\d+$/.test(k)).map(([k, v]) => [k, v.toLowerCase()]));
  const bodyFont = /\.m-text\s*\{[^}]*font-family:\s*var\((--font-\d+)\)/.exec(parts.get('system')?.css ?? '')?.[1];
  const fonts = Object.keys(vars).filter((k) => /^--font-\d+$/.test(k));
  if (!bodyFont || fonts.length !== 2) throw Error(`${id}: expected two font tokens and a .m-text body font`);
  return {
    id,
    head: html.slice(0, firstPart),
    notice: /<!--[\s\S]*?-->/.exec(html)[0],
    body,
    runtime,
    parts,
    vars,
    colors,
    fonts: { body: bodyFont, display: fonts.find((f) => f !== bodyFont) },
    // some templates clip sideways overflow on body/main; their sections need the same clip on another template's page
    clipsX: /(?:^|[\s,}])(?:body|main)\s*\{[^}]*overflow-x:\s*clip/.test(parts.get('base')?.css ?? ''),
    sections: sectionMarkup(html),
  };
}

// Every element carrying data-8b-section, keyed by its id attribute (the anchor the nav links to).
export function sectionMarkup(html) {
  const out = new Map();
  for (const m of html.matchAll(/data-8b-section="([^"]+)"/g)) {
    const start = html.lastIndexOf('<', m.index);
    const tag = /^<([a-z][\w-]*)/.exec(html.slice(start))[1];
    const end = closeOf(html, start, tag);
    const markup = html.slice(start, end);
    const anchor = /^<[^>]*\sid="([^"]+)"/.exec(markup)?.[1];
    if (!anchor) throw Error(`section "${m[1]}" has no id`);
    out.set(anchor, { id: m[1], anchor, markup });
  }
  return out;
}

export function closeOf(html, start, tag) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  for (let m; (m = re.exec(html)); ) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return m.index + m[0].length;
  }
  throw Error(`unclosed <${tag}> at ${start}`);
}

// Index just past the brace that closes the block opened at `open` (the index of "{").
export function blockEnd(css, open) {
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}' && --depth === 0) return i + 1;
  }
  throw Error('unbalanced CSS braces');
}

// Removes every `@keyframes name { ... }` block and returns the rest plus the removed blocks.
export function takeKeyframes(css) {
  const blocks = [];
  let rest = css;
  for (let at; (at = rest.search(/@keyframes\s/)) >= 0; ) {
    const end = blockEnd(rest, rest.indexOf('{', at));
    blocks.push(rest.slice(at, end));
    rest = rest.slice(0, at) + rest.slice(end);
  }
  return { rest, blocks };
}

export const keyframeNames = (css) => [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);

// Gives every listed keyframes name a suffix, in its definition and in every animation that uses it.
export function renameKeyframes(css, names, suffix) {
  if (!names.length) return css;
  const alt = [...names].sort((a, b) => b.length - a.length).map((n) => n.replace(/[-]/g, '\\-')).join('|');
  return css.replace(new RegExp(`(?<![\\w-])(${alt})(?![\\w-])`, 'g'), `$1${suffix}`);
}

// Wraps the rules of every `@layer x { ... }` block in `@scope <scope> { ... }`. Keyframes stay outside the scope
// (they are global by nature), and `html {` / `:root {` rules become `:scope {` so custom properties land on the root.
export function scopeLayers(css, scope) {
  let out = '';
  let from = 0;
  for (const m of css.matchAll(/@layer\s+[\w-]+\s*\{/g)) {
    if (m.index < from) continue;
    const open = m.index + m[0].length - 1;
    const end = blockEnd(css, open);
    const { rest, blocks } = takeKeyframes(css.slice(open + 1, end - 1));
    const inner = rest.replace(/(^|[\s}])(?:html|:root)(\s*\{)/g, '$1:scope$2');
    out += css.slice(from, open + 1) + `\n@scope ${scope} {${inner}}\n${blocks.join('\n')}\n}`;
    from = end;
  }
  return out + css.slice(from);
}

// Splits markup into text nodes and the rest. Text inside <script>/<style> or inside a data-8b-placeholder element
// (phone, email, ... filled from the brief's contact data) is never a text slot.
export function textNodes(markup) {
  const pieces = markup.split(/(<!--[\s\S]*?-->|<[^>]+>)/);
  const stack = [];
  return pieces.map((piece, i) => {
    if (i % 2) {
      const m = /^<(\/?)([a-z][\w-]*)/i.exec(piece);
      if (m && !m[1] && !VOID.has(m[2].toLowerCase()) && !piece.endsWith('/>')) stack.push({ tag: m[2].toLowerCase(), locked: /data-8b-placeholder=|^<(script|style)\b/i.test(piece) });
      else if (m?.[1]) {
        const at = stack.map((s) => s.tag).lastIndexOf(m[2].toLowerCase());
        if (at >= 0) stack.length = at;
      }
      return { tag: piece };
    }
    return { text: piece, slot: piece.trim() !== '' && !stack.some((s) => s.locked) };
  });
}

export const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
