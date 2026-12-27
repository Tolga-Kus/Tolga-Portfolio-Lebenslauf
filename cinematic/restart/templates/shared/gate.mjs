// MASCHINE OS template gate (original code). The only script a template page loads up front:
// it decides between the 3D experience and the 2D path and lazy-loads the 3D engine.
// No engine, three.js or GSAP code is imported here, so the entry stays tiny.

const MODE_PARAM = 'ansicht';

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function supportsWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

// Decision: an explicit ?ansicht=2d|3d wins; otherwise reduced motion means 2D.
export function chooseMode({ search, reducedMotion, webgl }) {
  const asked = new URLSearchParams(search).get(MODE_PARAM);
  if (asked === '2d') return { mode: '2d', reason: 'Sie sehen die 2D-Ansicht.' };
  if (!webgl) return { mode: '2d', reason: '3D ist auf diesem Gerät nicht verfügbar. Alle Inhalte und Kontaktwege bleiben hier nutzbar.' };
  if (asked === '3d') return { mode: '3d', reason: '' };
  if (reducedMotion) return { mode: '2d', reason: 'Reduzierte Bewegung ist aktiv. Das 3D-Erlebnis startet nur auf Wunsch.' };
  return { mode: '3d', reason: '' };
}

// Classic (non-module) vendor scripts such as GSAP, loaded only for the 3D path.
export function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = Object.assign(document.createElement('script'), { src, async: false });
    script.addEventListener('load', resolve, { once: true });
    script.addEventListener('error', () => reject(new Error('Script failed: ' + src)), { once: true });
    document.head.append(script);
  });
}

function loadStyles(hrefs) {
  return Promise.all(hrefs.map((href) => new Promise((resolve, reject) => {
    const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
    link.addEventListener('load', resolve, { once: true });
    link.addEventListener('error', () => reject(new Error('Stylesheet failed: ' + href)), { once: true });
    document.head.append(link);
  })));
}

// Engines report their own failure through a class (upstream behaviour); watch for it.
function watchFailure(failClasses, onFail) {
  const targets = [document.documentElement, document.body];
  const check = () => targets.some((el) => failClasses.some((name) => el.classList.contains(name)));
  const observer = new MutationObserver(() => { if (check()) { observer.disconnect(); onFail(); } });
  for (const el of targets) observer.observe(el, { attributes: true, attributeFilter: ['class'] });
  return observer;
}

export function setStatus(text) {
  const status = document.querySelector('[data-tpl-status]');
  if (status) status.textContent = text;
}

function show2D(reason, canStart3D) {
  document.documentElement.classList.remove('tpl-3d');
  document.body.classList.remove('loading');
  for (const link of document.querySelectorAll('[data-tpl-switch]')) {
    link.href = '?' + MODE_PARAM + '=3d';
    link.textContent = '3D starten';
    link.hidden = !canStart3D;
  }
  for (const link of document.querySelectorAll('[data-tpl-switch-flat]')) link.hidden = !canStart3D;
  setStatus(reason);
}

// prepare(): optional, runs before the engine (e.g. paint own images); start(): imports the engine.
export async function bootTemplate({ styles = [], failClasses = [], prepare, start }) {
  const webgl = supportsWebGL2();
  const decision = chooseMode({ search: location.search, reducedMotion: prefersReducedMotion(), webgl });
  if (decision.mode === '2d') return show2D(decision.reason, webgl), '2d';
  document.documentElement.classList.add('tpl-3d', 'js');
  document.body.classList.add('loading');
  const fail = () => show2D('Das 3D-Erlebnis konnte nicht starten. Alle Inhalte und Kontaktwege finden Sie hier in der 2D-Ansicht.', false);
  const observer = watchFailure(failClasses, fail);
  try {
    await loadStyles(styles);
    if (prepare) await prepare();
    await start();
    return '3d';
  } catch (error) {
    observer.disconnect();
    console.error('Template 3D start failed', error);
    fail();
    return '2d';
  }
}
