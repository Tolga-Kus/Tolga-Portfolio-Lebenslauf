// MASCHINE OS procedural brand artwork (original code, no external images).
// Replaces the upstream demo pictures (generated stock imagery without a reusable licence):
// every picture is painted on a canvas from the service's own title, colour and a seed.

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function hex(color, alpha = 1) {
  const n = parseInt(color.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? line + ' ' + word : word;
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

const MOTIFS = ['orbits', 'grid', 'bars', 'arcs'];

function drawMotif(ctx, w, h, motif, color, random) {
  ctx.save();
  ctx.strokeStyle = hex(color, 0.55);
  ctx.lineWidth = Math.max(1, w / 400);
  if (motif === 'orbits') {
    const cx = w * (0.55 + random() * 0.2), cy = h * (0.35 + random() * 0.15);
    for (let i = 1; i <= 6; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, i * w * 0.07, i * w * 0.045, -0.4, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = hex(color, 0.9); ctx.beginPath(); ctx.arc(cx, cy, w * 0.025, 0, Math.PI * 2); ctx.fill();
  } else if (motif === 'grid') {
    const step = w / (8 + Math.floor(random() * 5));
    for (let x = step; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - h * 0.3, h); ctx.stroke(); }
    for (let i = 0; i < 6; i++) { ctx.fillStyle = hex(color, 0.25 + random() * 0.5); ctx.fillRect(random() * w, random() * h * 0.6, step * 0.8, step * 0.8); }
  } else if (motif === 'bars') {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const bh = h * (0.15 + random() * 0.45);
      ctx.fillStyle = hex(color, 0.2 + (i / n) * 0.6);
      ctx.fillRect(w * 0.1 + i * (w * 0.8 / n), h * 0.68 - bh, w * 0.8 / n * 0.6, bh);
    }
  } else {
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(w * 0.1, h * 1.05, (i + 2) * w * 0.12, -Math.PI / 2, 0); ctx.stroke(); }
  }
  ctx.restore();
}

// Paints a picture into the canvas. opts: {title, kicker, color, seed}
export function paintArt(canvas, { title, kicker = 'MASCHINE OS', color = '#e4ba83', seed = 1 }) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const random = rng(seed * 7919 + 17);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#16191c');
  bg.addColorStop(0.55, hex(color, 0.35));
  bg.addColorStop(1, '#0c0d0e');
  ctx.fillStyle = '#101112'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.7, h * 0.25, 0, w * 0.7, h * 0.25, w * 0.8);
  glow.addColorStop(0, hex(color, 0.45)); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  drawMotif(ctx, w, h, MOTIFS[seed % MOTIFS.length], color, random);
  // film grain for atmosphere
  for (let i = 0; i < (w * h) / 180; i++) { ctx.fillStyle = `rgba(255,255,255,${random() * 0.05})`; ctx.fillRect(random() * w, random() * h, 1, 1); }
  const pad = w * 0.07;
  const lineHeight = w * 0.085;
  ctx.font = `400 ${Math.round(w * 0.072)}px Georgia, serif`;
  const lines = wrap(ctx, title, w - pad * 2).slice(0, 4);
  const firstBaseline = h - pad - lineHeight * (lines.length - 1);
  ctx.fillStyle = '#f6f2ea';
  lines.forEach((line, i) => ctx.fillText(line, pad, firstBaseline + i * lineHeight));
  ctx.fillStyle = '#e4ba83';
  ctx.font = `600 ${Math.round(w * 0.032)}px system-ui, sans-serif`;
  ctx.fillText(String(kicker).toUpperCase(), pad, firstBaseline - lineHeight * 1.05);
  return canvas;
}

export function artCanvas(opts, width = 640, height = 800) {
  return paintArt(Object.assign(document.createElement('canvas'), { width, height }), opts);
}

// Resolves to a same-document blob: URL (allowed by the page CSP), never a remote request.
export function artURL(opts, width, height) {
  const canvas = artCanvas(opts, width, height);
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('Artwork failed'))), 'image/png'));
}

const defaultApply = (el, url) => {
  if (el instanceof HTMLImageElement) el.src = url;
  else el.style.backgroundImage = `url("${url}")`;
};

// Paints every element carrying data-art-* attributes; resolves once the pictures can be decoded.
export async function paintPictures(selector, width, height, apply = defaultApply) {
  const elements = [...document.querySelectorAll(selector)];
  await Promise.all(elements.map(async (el) => {
    const url = await artURL({
      title: el.dataset.artTitle,
      kicker: el.dataset.artKicker,
      color: el.dataset.artColor,
      seed: Number(el.dataset.artSeed) || 1,
    }, width, height);
    apply(el, url);
    if (el instanceof HTMLImageElement) await el.decode();
  }));
  return elements.length;
}
