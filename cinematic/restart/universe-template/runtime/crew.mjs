// Cursor crew for the universe template: the same vendored cursor-crew 0.1.1 (MIT, Alexander Gadin) as the platform
// homepage, but the 20 cursor names come from the customer's own slots (#crew-config): the crew visibly builds
// THIS company's sections. Same rules as the homepage: desktop intro, compact mobile illustration, reduced motion
// skips, ?crew forces, ?crew=0 / ?nocrew disables, automated browsers skip unless forced. No network, no storage.
import { crew, rollOnce, optionsFromUrl } from './vendor/cursor-crew/index.js';
import { crewMode, showMobileCrew } from './crew-mobile.mjs';

const cfg = JSON.parse(document.getElementById('crew-config')?.textContent || '{}');
const names = Array.isArray(cfg.names) && cfg.names.length ? cfg.names.map(String) : ['Layout'];
const colors = Array.isArray(cfg.colors) && cfg.colors.length ? cfg.colors : ['#92e8d8'];
const params = new URLSearchParams(location.search);
const forced = params.has('crew') && params.get('crew') !== '0';
const optedOut = params.has('nocrew') || params.get('crew') === '0' || (navigator.webdriver && !forced);
const mode = crewMode({ width: innerWidth, fine: matchMedia('(pointer: fine)').matches,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, optedOut });
document.documentElement.dataset.crew = mode;

if (mode === 'mobile') showMobileCrew(names, colors);
if (mode === 'desktop' && (forced || rollOnce('universe-demo', { chance: 1, desktopOnly: true, minWidth: 900 }))) {
  crew(undefined, {
    names,
    colors,
    boxColor: cfg.boxColor || '#92e8d8',
    guideColor: cfg.guideColor || '#ff8fb1',
    minCursors: names.length,
    maxCursors: names.length,
    perCursor: 1,
    speed: 0.8,
    buildOnScroll: true,
    ...optionsFromUrl(),
  });
}
