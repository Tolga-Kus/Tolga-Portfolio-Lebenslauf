// Galerie entry (original code): paints the service pictures, then lazy-loads the upstream hall.
import { bootTemplate, loadScript } from '../shared/gate.mjs';
import { paintPictures } from '../shared/brand-art.mjs';

const VENDOR = '../../../cinematic-assets/vendor/';
const GSAP = VENDOR + 'gsap-3.15.0/';

bootTemplate({
  styles: ['./css/base.css', './css/panel.css', './galerie.css'],
  failClasses: ['no-webgl'],
  prepare: () => paintPictures('img[data-art-title]', 640, 800),
  async start() {
    await loadScript(GSAP + 'gsap.min.js');
    await loadScript(VENDOR + 'lenis-1.3.30/lenis.min.js');
    await import('./js/index10.js');
  },
});
