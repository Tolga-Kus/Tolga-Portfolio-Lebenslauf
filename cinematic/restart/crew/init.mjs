// cursor-crew intro for the platform homepage: named MASCHINE OS agents build the page.
// Vendored cursor-crew 0.1.1 (MIT, Alexander Gadin), no network access, no storage.
// Desktop with a fine pointer only; never for prefers-reduced-motion; click or Esc skips.
// `?crew` forces it, `?crew=0` or `?nocrew` turns it off; automated browsers skip it unless forced.
import { crew, rollOnce, optionsFromUrl } from './vendor/index.js';

const AGENTS = ['Jarvis', 'Research', 'Creative', 'Distribution', 'SEO', 'Analytics', 'Leads', 'Nurture'];
const COLORS = ['#92e8d8', '#7aa7ff', '#ff8fb1', '#ffd27a', '#b69cff', '#7de38f', '#ff9f6e', '#6fd3ff'];

const params = new URLSearchParams(location.search);
const forced = params.has('crew') && params.get('crew') !== '0';
// Automated browsers (QA, crawlers) get the finished page unless ?crew forces the intro.
const optedOut = params.has('nocrew') || params.get('crew') === '0' || (navigator.webdriver && !forced);

if (!optedOut && rollOnce('mos-home', { chance: 1, desktopOnly: true, minWidth: 900 })) {
  for (const node of document.querySelectorAll('canvas, video, iframe, #mos-sidebar, [aria-hidden="true"]')) {
    node.setAttribute('data-crew-ignore', '');
  }
  crew(undefined, {
    names: AGENTS,
    colors: COLORS,
    boxColor: '#92e8d8',
    guideColor: '#ff8fb1',
    maxCursors: 20,
    buildOnScroll: true,
    ...optionsFromUrl(),
  });
}
