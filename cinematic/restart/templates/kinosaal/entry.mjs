// Kinosaal entry (original code): decides 3D vs 2D; the engine is imported only for 3D.
import { bootTemplate, loadScript } from '../shared/gate.mjs';

const VENDOR = '../../../cinematic-assets/vendor/';
const GSAP = VENDOR + 'gsap-3.15.0/';

bootTemplate({
  styles: ['./css/base.css', './kinosaal.css'],
  failClasses: ['no-3d'],
  async start() {
    await loadScript(GSAP + 'gsap.min.js');
    await import('./js/app.js');
  },
});
