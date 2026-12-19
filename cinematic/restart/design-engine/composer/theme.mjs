// #745 P1 theme recolouring. Every 8b template keeps its palette in --color-N tokens. A theme names three brand
// colours (paper, ink, accent); each template's tokens are mapped onto them by their role, so sections from different
// templates share one look:
//   accents  (chroma > ACCENT_CHROMA): the strongest one becomes the brand accent, the others turn by the same hue angle
//   neutrals: placed between ink and paper by their lightness, so mid greys keep their relative position
const ACCENT_CHROMA = 0.06;
export const MIN_TEXT_CONTRAST = 4.5;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHex(hex) {
  if (!HEX.test(hex)) throw Error(`not a hex colour: ${hex}`);
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

const toHex = (rgb) => '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const gam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function rgbToOklab([r, g, b]) {
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}

function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(gam);
}

export function oklch(hex) {
  const [L, a, b] = rgbToOklab(parseHex(hex));
  return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180) / Math.PI };
}

// Back to sRGB; chroma shrinks until the colour fits the gamut, so a turned accent never clips to a different hue.
export function fromOklch({ L, C, H }) {
  for (let c = C; c >= 0; c -= 0.005) {
    const rad = (H * Math.PI) / 180;
    const rgb = oklabToRgb([L, c * Math.cos(rad), c * Math.sin(rad)]);
    if (rgb.every((v) => v >= -0.001 && v <= 1.001)) return toHex(rgb);
  }
  return toHex(oklabToRgb([L, 0, 0]));
}

const mixLab = (from, to, t) => {
  const [a, b] = [rgbToOklab(parseHex(from)), rgbToOklab(parseHex(to))];
  return toHex(oklabToRgb(a.map((v, i) => v + (b[i] - v) * t)));
};

export function contrast(x, y) {
  const lum = (hex) => {
    const [r, g, b] = parseHex(hex).map(lin);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
}

// Role of every colour token of one template: its accent(s), the paper (lightest neutral) and the ink (darkest).
export function roles(colors) {
  const byL = Object.entries(colors).map(([token, hex]) => ({ token, hex, ...oklch(hex) })).sort((p, q) => q.L - p.L);
  if (byL.length < 2) throw Error('palette needs at least two colours');
  const [paper, ink] = [byL[0], byL.at(-1)];
  const middle = byL.slice(1, -1);
  const accents = middle.filter((e) => e.C > ACCENT_CHROMA).sort((p, q) => q.C - p.C);
  // a greyscale palette has no accent: the ink stands in and the template stays greyscale
  return { accent: accents[0]?.hex ?? ink.hex, paper: paper.hex, ink: ink.hex, accents };
}

export function validateTheme(theme) {
  for (const key of ['paper', 'ink', 'accent']) parseHex(theme[key]);
  const ratio = contrast(theme.paper, theme.ink);
  if (ratio < MIN_TEXT_CONTRAST) throw Error(`theme ink on paper has contrast ${ratio.toFixed(2)}, needs ${MIN_TEXT_CONTRAST}`);
  return theme;
}

// Maps one template's --color-N tokens onto the theme. Returns a new object; the input stays unchanged.
export function recolor(colors, theme) {
  const own = roles(colors);
  if (['paper', 'ink', 'accent'].every((k) => own[k] === theme[k].toLowerCase())) return { ...colors };
  const lead = oklch(own.accent);
  const turn = oklch(theme.accent).H - lead.H;
  const [inkL, paperL] = [oklch(own.ink).L, oklch(own.paper).L];
  const out = {};
  const accents = new Set(own.accents.map((a) => a.hex));
  for (const [token, hex] of Object.entries(colors)) {
    const c = oklch(hex);
    if (hex === own.paper) out[token] = theme.paper.toLowerCase();
    else if (hex === own.ink) out[token] = theme.ink.toLowerCase();
    else if (hex === own.accent) out[token] = theme.accent.toLowerCase();
    else if (accents.has(hex)) out[token] = fromOklch({ ...c, H: c.H + turn });
    else out[token] = mixLab(theme.ink, theme.paper, paperL === inkL ? 1 : (c.L - inkL) / (paperL - inkL));
  }
  return out;
}

export const themeOf = (colors) => {
  const { paper, ink, accent } = roles(colors);
  return { paper, ink, accent };
};
