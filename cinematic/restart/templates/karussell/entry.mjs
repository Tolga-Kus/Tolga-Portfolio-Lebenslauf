// Karussell entry (original code): paints the card pictures, then lazy-loads GSAP and the upstream carousel.
import { bootTemplate, loadScript } from '../shared/gate.mjs';
import { paintPictures } from '../shared/brand-art.mjs';

const VENDOR = '../../../cinematic-assets/vendor/';
const GSAP = VENDOR + 'gsap-3.15.0/';
const setCardImage = (el, url) => el.style.setProperty('--img', `url("${url}")`);

bootTemplate({
  styles: ['./css/base.css', './karussell.css'],
  async prepare() {
    await paintPictures('.card[data-art-title]', 480, 640, setCardImage);
    await paintPictures('.grid__item-image[data-art-title]', 480, 640);
  },
  async start() {
    for (const file of ['gsap.min.js', 'ScrollTrigger.min.js', 'ScrollSmoother.min.js', 'SplitText.min.js']) await loadScript(GSAP + file);
    await import('./js/index.js');
  },
});
