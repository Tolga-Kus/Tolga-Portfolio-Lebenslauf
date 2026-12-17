// MASCHINE OS procedural showreel (original code) for the Kinosaal template.
// Replaces the upstream film file (a cut of Blender Studio's "Charge", CC BY 4.0, ~9 MB) and its poster:
// the film is painted on a canvas every frame, so no video, image or third-party media is shipped.
// Same public API as upstream js/film.js (Film) so the unchanged engine can use it.
// The scenes are timed to the unchanged upstream 4D cue track (js/cues.js): fog 5–13 s,
// flashes 22–31 s, sparks 38–40 s, embers 40–51 s.
import * as THREE from 'three/webgpu';
import { filmColors, filmAverage, CELLS_X, CELLS_Y } from './light.js';

export const SHOWREEL_DURATION = 52;
const WIDTH = 956;
const HEIGHT = 400; // 2.39:1, the upstream screen's ratio

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (v) => 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const window01 = (t, from, to, fade = 0.8) => clamp01(Math.min((t - from) / fade, (to - t) / fade));

// Full-screen flashes, at the same moments as the upstream cue track's strobes.
const FLASHES = [
  [22.5, '#e6f0ff', 0.5], [22.85, '#e6f0ff', 0.4], [25.3, '#ff40bf', 0.9], [26.3, '#59ccff', 0.4],
  [27.55, '#ff8026', 0.6], [28.5, '#ff8026', 0.7], [29.5, '#59ccff', 1], [29.85, '#59ccff', 0.7],
  [30.2, '#59ccff', 0.9], [30.55, '#59ccff', 0.6], [30.9, '#59ccff', 0.5], [35.75, '#59ccff', 0.6], [40.8, '#ff8026', 0.5],
];

const CHAPTERS = [
  [0, 5.2, 'MASCHINE OS', 'präsentiert'],
  [5.2, 13, 'Heute', 'Prozesse im Nebel: Listen, Mails, Rückfragen'],
  [13, 22, 'Jarvis plant', 'Auftrag verstehen, Schritte und Freigaben ordnen'],
  [22, 31, 'Agenten starten', 'Daten prüfen, Entwürfe bauen, Abweichungen melden'],
  [31, 40, 'Prüfung & Freigabe', 'Sie entscheiden. Nichts passiert ohne Ihr OK.'],
  [40, 52, 'Ergebnis', 'Ihr digitaler Mitarbeiter. Projekt anfragen.'],
];

// A media-element stand-in: the clock the engine reads (currentTime) and the 'ended' event.
export class ShowreelMedia extends EventTarget {
  constructor() {
    super();
    this.duration = SHOWREEL_DURATION;
    this.muted = false;
    this.paused = true;
    this.offset = 0;
    this.startedAt = 0;
  }
  get currentTime() {
    return this.paused ? this.offset : Math.min(this.duration, this.offset + (performance.now() - this.startedAt) / 1000);
  }
  set currentTime(value) {
    this.offset = Math.max(0, Math.min(this.duration, Number(value) || 0));
    this.startedAt = performance.now();
  }
  async play() {
    if (!this.paused) return;
    this.startedAt = performance.now();
    this.paused = false;
  }
  pause() {
    if (this.paused) return;
    this.offset = this.currentTime;
    this.paused = true;
  }
  tick() {
    if (!this.paused && this.currentTime >= this.duration) {
      this.pause();
      this.dispatchEvent(new Event('ended'));
    }
  }
}

function drawFrame(ctx, t) {
  const w = WIDTH, h = HEIGHT;
  ctx.fillStyle = '#07090b';
  ctx.fillRect(0, 0, w, h);

  // fog (5–13 s): drifting teal mist
  const fog = window01(t, 5.2, 13, 1.4);
  if (fog > 0) {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 173 + t * 38) % (w + 400)) - 200, y = h * (0.3 + 0.08 * Math.sin(i + t * 0.6));
      const g = ctx.createRadialGradient(x, y, 0, x, y, 260);
      g.addColorStop(0, `rgba(110,190,200,${0.32 * fog})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }
  // plan (13–22 s): nodes connected in a growing network
  const plan = window01(t, 13, 22.4, 1);
  if (plan > 0) {
    const n = 14, grow = clamp01((t - 13) / 7);
    ctx.strokeStyle = `rgba(129,214,229,${0.75 * plan})`; ctx.fillStyle = `rgba(228,186,131,${plan})`; ctx.lineWidth = 2;
    for (let i = 0; i < n * grow; i++) {
      const x = w * (0.12 + 0.76 * (i / (n - 1))), y = h * (0.5 + 0.28 * Math.sin(i * 1.7));
      const nx = w * (0.12 + 0.76 * ((i + 1) / (n - 1))), ny = h * (0.5 + 0.28 * Math.sin((i + 1) * 1.7));
      if (i + 1 < n * grow) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
    }
  }
  // agents (22–31 s): moving lanes of work items
  const agents = window01(t, 22, 31.5, 0.6);
  if (agents > 0) {
    for (let lane = 0; lane < 5; lane++) {
      const y = h * (0.2 + lane * 0.15);
      ctx.fillStyle = `rgba(255,255,255,${0.06 * agents})`; ctx.fillRect(0, y - 2, w, 4);
      for (let k = 0; k < 6; k++) {
        const x = ((k * 190 + t * (120 + lane * 40)) % (w + 120)) - 60;
        ctx.fillStyle = lane % 2 ? `rgba(228,186,131,${agents})` : `rgba(129,214,229,${agents})`;
        ctx.fillRect(x, y - 12, 60, 24);
      }
    }
  }
  // review (31–40 s): checklist rows ticking green, sparks 38–40 s
  const review = window01(t, 31, 40.4, 0.8);
  if (review > 0) {
    for (let r = 0; r < 4; r++) {
      const done = t > 32 + r * 1.8;
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * review})`; ctx.strokeRect(w * 0.3, h * (0.22 + r * 0.16), 34, 34);
      if (done) { ctx.fillStyle = `rgba(120,220,160,${review})`; ctx.fillRect(w * 0.3 + 7, h * (0.22 + r * 0.16) + 7, 20, 20); }
      ctx.fillStyle = `rgba(255,255,255,${0.35 * review})`; ctx.fillRect(w * 0.3 + 54, h * (0.22 + r * 0.16) + 12, w * 0.3, 10);
    }
    if (t > 38 && t < 40) for (let i = 0; i < 40; i++) {
      const a = i * 2.4 + t * 9, rr = ((t - 38) * 300 + i * 7) % 260;
      ctx.fillStyle = 'rgba(255,170,80,0.9)'; ctx.fillRect(w / 2 + Math.cos(a) * rr, h / 2 + Math.sin(a) * rr * 0.5, 3, 3);
    }
  }
  // result (40–52 s): warm light and embers
  const result = window01(t, 40, 52, 1.5);
  if (result > 0) {
    const g = ctx.createRadialGradient(w / 2, h * 0.9, 0, w / 2, h * 0.9, w * 0.7);
    g.addColorStop(0, `rgba(255,150,70,${0.55 * result})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 50; i++) {
      const x = (i * 97.3) % w, y = h - ((t * 40 + i * 53) % h);
      ctx.fillStyle = `rgba(255,190,110,${0.6 * result})`; ctx.fillRect(x, y, 2, 2);
    }
  }
  // flashes
  for (const [at, color, strength] of FLASHES) {
    const k = t - at;
    if (k >= 0 && k < 0.25) { ctx.globalAlpha = strength * (1 - k / 0.25); ctx.fillStyle = color; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1; }
  }
  // titles
  for (const [from, to, title, line] of CHAPTERS) {
    const a = window01(t, from, to, 0.7);
    if (a <= 0) continue;
    ctx.globalAlpha = a;
    ctx.fillStyle = '#e4ba83'; ctx.font = '600 18px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(title.toUpperCase(), w / 2, h * 0.78);
    ctx.fillStyle = '#f6f2ea'; ctx.font = '400 30px Georgia, serif';
    ctx.fillText(line, w / 2, h * 0.88);
    ctx.globalAlpha = 1; ctx.textAlign = 'start';
  }
  const fade = clamp01(Math.min(t / 0.8, (SHOWREEL_DURATION - t) / 1.2));
  if (fade < 1) { ctx.fillStyle = `rgba(0,0,0,${1 - fade})`; ctx.fillRect(0, 0, w, h); }
}

function drawPoster(ctx) {
  const w = WIDTH, h = HEIGHT;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#15202a'); g.addColorStop(0.6, '#3a2c1e'); g.addColorStop(1, '#0b0c0d');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(228,186,131,0.5)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.ellipse(w * 0.72, h * 0.45, i * 46, i * 30, -0.3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#e4ba83'; ctx.font = '600 20px system-ui, sans-serif'; ctx.fillText('MASCHINE OS · SHOWREEL', 60, h * 0.36);
  ctx.fillStyle = '#f6f2ea'; ctx.font = '400 58px Georgia, serif'; ctx.fillText('Der digitale', 60, h * 0.55); ctx.fillText('Mitarbeiter', 60, h * 0.72);
  ctx.fillStyle = 'rgba(246,242,234,0.7)'; ctx.font = '400 18px system-ui, sans-serif'; ctx.fillText('Eigene Animation · Demo-Vorstellung', 60, h * 0.86);
}

export class Film {
  constructor(media) {
    this.video = media;
    this.canvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
    this.context = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.small = Object.assign(document.createElement('canvas'), { width: 64, height: 27 });
    this.cells = Object.assign(document.createElement('canvas'), { width: CELLS_X, height: CELLS_Y });
    this.smallContext = this.small.getContext('2d');
    this.cellsContext = this.cells.getContext('2d', { willReadFrequently: true });
    this.targets = filmColors.map(() => new THREE.Vector3());
    this.playing = false;
    this.lastDrawn = -1;
    drawFrame(this.context, 0);
  }

  // The poster is painted, not loaded: the url argument of the upstream API is ignored.
  async loadPoster() {
    this.posterCanvas = Object.assign(document.createElement('canvas'), { width: WIDTH, height: HEIGHT });
    drawPoster(this.posterCanvas.getContext('2d'));
    this.poster = new THREE.CanvasTexture(this.posterCanvas);
    this.poster.colorSpace = THREE.SRGBColorSpace;
    this.sample(this.posterCanvas, true);
  }

  sample(source, instant = false) {
    this.smallContext.drawImage(source, 0, 0, this.small.width, this.small.height);
    this.cellsContext.drawImage(this.small, 0, 0, CELLS_X, CELLS_Y);
    const data = this.cellsContext.getImageData(0, 0, CELLS_X, CELLS_Y).data;
    for (let y = 0; y < CELLS_Y; y++) {
      for (let x = 0; x < CELLS_X; x++) {
        const k = (y * CELLS_X + x) * 4;
        const target = this.targets[(CELLS_Y - 1 - y) * CELLS_X + x];
        target.set(toLinear(data[k] / 255), toLinear(data[k + 1] / 255), toLinear(data[k + 2] / 255));
      }
    }
    if (instant) filmColors.forEach((c, i) => c.copy(this.targets[i]));
  }

  update(dt) {
    this.video.tick();
    if (this.playing) {
      const t = this.video.currentTime;
      // ~30 frames a second, like a film
      if (Math.abs(t - this.lastDrawn) >= 1 / 30) {
        drawFrame(this.context, t);
        this.texture.needsUpdate = true;
        this.sample(this.canvas);
        this.lastDrawn = t;
      }
    }
    const average = filmAverage.value.set(0, 0, 0);
    filmColors.forEach((color, i) => {
      const target = this.targets[i];
      const rate = luminance(target) > luminance(color) ? 40 : 14;
      color.lerp(target, 1 - Math.exp(-dt * rate));
      average.add(color);
    });
    average.multiplyScalar(1 / filmColors.length);
  }

  async play() {
    this.video.muted = false;
    await this.video.play();
    this.playing = true;
  }

  pause() {
    this.video.pause();
    this.playing = false;
  }

  showPoster() {
    this.sample(this.posterCanvas);
  }

  rewind() {
    this.video.currentTime = 0;
    this.lastDrawn = -1;
  }
}
