// Theme tokens and universe-scene parameters for the universe template. The visual identity of the platform
// homepage (dark space, glowing planet with ring, warm accent pills, sans + italic serif headline) is the constant;
// the customer's colour only tints accent, planet, ring and dust. Every text pair is checked for WCAG AA (4.5:1).
import { contrast } from '../site-factory/tokens.mjs';

export const BASE = Object.freeze({ bg: '#0b0a0c', surface: '#16141a', text: '#f5f1ea', muted: '#aba49b', line: '#2c2832' });
export const PRESETS = Object.freeze({
  friseur: Object.freeze({ accent: '#e3a86c', density: 0.7, speed: 0.8, planetScale: 0.2 }),
  handwerk: Object.freeze({ accent: '#ff6b2c', density: 0.85, speed: 1, planetScale: 0.22 }),
  praxis: Object.freeze({ accent: '#5ec2b7', density: 0.45, speed: 0.6, planetScale: 0.18 }),
  allgemein: Object.freeze({ accent: '#ff6b2c', density: 0.75, speed: 0.9, planetScale: 0.21 }),
});
export const FONTS = Object.freeze({
  sans: "'Avenir Next','Inter','Segoe UI',Helvetica,Arial,sans-serif",
  serif: "'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif",
});
export const AA = 4.5;

const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));

// Lighten towards white until the colour reads as text on `bg` (accent links, headline italics).
export function readableOn(color, bg, min = AA) {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    const c = mix(color, '#ffffff', t);
    if (contrast(c, bg) >= min) return c;
  }
  return '#ffffff';
}

// Text on an accent-filled button: black or white, and the accent itself is nudged until one of them passes AA.
export function buttonPair(accent) {
  for (let t = 0; t <= 1.0001; t += 0.05) {
    for (const [fill, towards] of [[mix(accent, '#ffffff', t), 'light'], [mix(accent, '#000000', t), 'dark']]) {
      const ink = contrast('#000000', fill) >= contrast('#ffffff', fill) ? '#000000' : '#ffffff';
      if (contrast(ink, fill) >= AA) return { fill, ink, adjusted: t > 0 ? towards : null };
    }
  }
  return { fill: '#ffffff', ink: '#000000', adjusted: 'fallback' };
}

const hash = (s) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);

// Returns { tokens, scene, notes }: tokens become CSS custom properties, scene drives runtime/universe.mjs.
export function buildTheme(profile) {
  const preset = PRESETS[profile.industry] ?? PRESETS.allgemein;
  const source = profile.colors.accent ? 'profile:colors.accent' : profile.colors.primary ? 'profile:colors.primary' : `preset:${profile.industry}`;
  const brand = profile.colors.accent ?? profile.colors.primary ?? preset.accent;
  const button = buttonPair(brand);
  const tokens = Object.freeze({
    ...BASE,
    accent: button.fill,
    accentInk: button.ink,
    accentText: readableOn(brand, BASE.bg),
    glow: mix(brand, BASE.bg, 0.35),
  });
  const notes = [];
  if (button.adjusted) notes.push(`Akzentfarbe für lesbaren Button-Text angepasst (${brand} → ${button.fill})`);
  const scene = Object.freeze({
    seed: hash(profile.slug) % 997,
    density: preset.density,
    speed: preset.speed,
    planetScale: preset.planetScale,
    ring: true,
    palette: Object.freeze({
      space: BASE.bg,
      planet: mix(brand, '#101018', 0.55),
      light: mix(brand, '#ffffff', 0.25),
      ring: mix(brand, '#ffffff', 0.55),
      dust: brand,
    }),
  });
  return { tokens, scene, colorSource: source, notes };
}

export function contrastChecks(tokens) {
  return [['text', 'bg'], ['text', 'surface'], ['muted', 'bg'], ['muted', 'surface'], ['accentText', 'bg'], ['accentInk', 'accent']]
    .map(([fg, bg]) => ({ fg, bg, ratio: Math.round(contrast(tokens[fg], tokens[bg]) * 100) / 100 }));
}
