// cursor-crew intro for the platform homepage: named MASCHINE OS agents build the page.
// Vendored cursor-crew 0.1.1 (MIT, Alexander Gadin), no network access, no storage.
// Desktop: original 20-cursor intro. Touch: nonblocking compact role illustration; reduced motion always skips.
// `?crew` forces it, `?crew=0` or `?nocrew` turns it off; automated browsers skip it unless forced.
import { crew, rollOnce, optionsFromUrl } from './vendor/index.js';
import { crewMode, showMobileCrew } from './mobile.mjs';

// The 20 MASCHINE OS marketing roles from the Marketing-Karte (#740), one per cursor.
const AGENTS = ['Jarvis', 'Trend', 'Audience', 'Keyword', 'Post', 'Video', 'Grafik', 'Voiceover', 'Editor', 'Freigabe',
  'Scheduler', 'Community', 'Newsletter', 'Sequenzen', 'Leads', 'Booking', 'SEO', 'Page Update', 'Analytics', 'Revenue'];
const COLORS = ['#92e8d8', '#7aa7ff', '#ff8fb1', '#ffd27a', '#b69cff', '#7de38f', '#ff9f6e', '#6fd3ff'];

const params = new URLSearchParams(location.search);
const forced = params.has('crew') && params.get('crew') !== '0';
// Automated browsers (QA, crawlers) get the finished page unless ?crew forces the intro.
const optedOut = params.has('nocrew') || params.get('crew') === '0' || (navigator.webdriver && !forced);

const mode = crewMode({width: innerWidth, fine: matchMedia('(pointer: fine)').matches,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, optedOut});
if (mode === 'mobile') {
  showMobileCrew(AGENTS, COLORS);
}
if (mode === 'desktop' && rollOnce('mos-home', { chance: 1, desktopOnly: true, minWidth: 900 })) {
  for (const node of document.querySelectorAll('canvas, video, iframe, #mos-sidebar, [aria-hidden="true"]')) {
    node.setAttribute('data-crew-ignore', '');
  }
  crew(undefined, {
    names: AGENTS,
    colors: COLORS,
    boxColor: '#92e8d8',
    guideColor: '#ff8fb1',
    minCursors: 20,
    maxCursors: 20,
    perCursor: 1,
    speed: 0.8,
    buildOnScroll: true,
    ...optionsFromUrl(),
  });
}
