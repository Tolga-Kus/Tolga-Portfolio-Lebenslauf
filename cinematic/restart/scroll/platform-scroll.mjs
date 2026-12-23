// Platform scroll: gives every MASCHINE OS platform page the same smooth wheel scrolling as the
// Frontend-Studio (the pinned Lenis 1.1.18 runtime already shipped in cinematic-assets/tsrow) plus a
// thin reading-progress line in the platform accent colour. Native scrolling stays the fallback:
// reduced motion, touch-only devices, pages with their own scroll engine and locked pages are left alone.

export const LENIS_OPTIONS = Object.freeze({
  duration: 1.2,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  orientation: 'vertical',
  gestureOrientation: 'vertical',
  smoothWheel: true,
  autoRaf: true,
});

const OWN_ENGINE_CLASSES = ['lenis', 'has-scroll-smooth', 'has-scroll-init'];
const LOCK_CLASS = /(^|[-_\s])(lock|locked|no-scroll|noscroll|modal-open|menu-open|is-open)($|[-_\s])/i;

// Decide whether smooth scrolling should run. Pure so it can be tested without a browser.
export function smoothMode({ reduced = false, finePointer = true, ownEngine = false, optOut = false } = {}) {
  if (optOut || reduced) return 'native';
  if (ownEngine) return 'native';
  if (!finePointer) return 'native';
  return 'smooth';
}

// A wheel event over a nested scroll area (chat logs, tables, side panels, shadow-DOM panes) or an
// interactive canvas/form control must scroll that element natively, never the page behind it.
export function isNestedScroller(node, view = globalThis) {
  if (!node || node.nodeType !== 1) return false;
  const tag = node.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'CANVAS' || tag === 'IFRAME') return true;
  if (node.hasAttribute?.('data-lenis-prevent')) return true;
  const style = view.getComputedStyle?.(node);
  if (!style) return false;
  const oy = style.overflowY;
  return (oy === 'auto' || oy === 'scroll' || oy === 'overlay') && node.scrollHeight > node.clientHeight + 1;
}

export function progressRatio(scrollY, scrollHeight, innerHeight) {
  const max = scrollHeight - innerHeight;
  if (!(max > 0)) return 0;
  return Math.min(1, Math.max(0, scrollY / max));
}

function hasOwnEngine(doc) {
  const html = doc.documentElement;
  if (html.hasAttribute('data-mos-native-scroll')) return true;
  if (OWN_ENGINE_CLASSES.some((c) => html.classList.contains(c))) return true;
  return Boolean(doc.querySelector('[data-scroll-container],.lenis'));
}

function pageLocked(doc, view) {
  const html = doc.documentElement;
  const body = doc.body;
  if (!body) return true;
  if (view.getComputedStyle(body).overflowY === 'hidden') return true;
  if (html.style.overflow === 'hidden' || html.style.overflowY === 'hidden') return true;
  if (LOCK_CLASS.test(html.className) || LOCK_CLASS.test(body.className)) return true;
  return Boolean(doc.querySelector('dialog[open][aria-modal="true"],dialog:modal'));
}

function mountProgress(doc, view) {
  const bar = doc.createElement('div');
  bar.className = 'mos-scroll-progress';
  bar.setAttribute('aria-hidden', 'true');
  doc.body.append(bar);
  let queued = false;
  const paint = () => {
    queued = false;
    const ratio = progressRatio(view.scrollY, doc.documentElement.scrollHeight, view.innerHeight);
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    bar.toggleAttribute('data-idle', ratio === 0);
  };
  const queue = () => { if (!queued) { queued = true; view.requestAnimationFrame(paint); } };
  view.addEventListener('scroll', queue, { passive: true });
  view.addEventListener('resize', queue, { passive: true });
  paint();
}

function loadLenis(doc, src) {
  if (globalThis.Lenis) return Promise.resolve(globalThis.Lenis);
  return new Promise((resolve, reject) => {
    const s = doc.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => (globalThis.Lenis ? resolve(globalThis.Lenis) : reject(new Error('Lenis global missing')));
    s.onerror = () => reject(new Error('Lenis runtime could not be loaded: ' + src));
    doc.head.append(s);
  });
}

function watchLocks(doc, view, lenis) {
  const sync = () => (pageLocked(doc, view) ? lenis.stop() : lenis.start());
  const mo = new view.MutationObserver(sync);
  const opts = { attributes: true, attributeFilter: ['class', 'style', 'open'] };
  mo.observe(doc.documentElement, opts);
  mo.observe(doc.body, { ...opts, subtree: true });
}

export async function startPlatformScroll(doc = document, view = window) {
  const html = doc.documentElement;
  if (html.dataset.mosScroll) return html.dataset.mosScroll;
  mountProgress(doc, view);
  const mode = smoothMode({
    reduced: view.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: view.matchMedia('(any-pointer: fine)').matches,
    ownEngine: hasOwnEngine(doc) || Boolean(view.lenis),
    optOut: html.hasAttribute('data-mos-native-scroll'),
  });
  html.dataset.mosScroll = mode;
  if (mode !== 'smooth') return mode;
  const src = new URL('../../cinematic-assets/tsrow/lenis.min.js', import.meta.url).href;
  try {
    const Lenis = await loadLenis(doc, src);
    const lenis = new Lenis({ ...LENIS_OPTIONS, prevent: (node) => isNestedScroller(node, view) });
    watchLocks(doc, view, lenis);
    if (pageLocked(doc, view)) lenis.stop();
    view.mosLenis = lenis;
    return mode;
  } catch (error) {
    // Native scrolling keeps working; report the reason instead of failing silently.
    html.dataset.mosScroll = 'native';
    console.warn('[platform-scroll]', error.message);
    return 'native';
  }
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  const run = () => { startPlatformScroll().catch((e) => console.warn('[platform-scroll]', e.message)); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run, { once: true });
  else run();
}
