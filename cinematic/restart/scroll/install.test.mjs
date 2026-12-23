import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install, injectTags, shouldInstall, tagsFor, cspAllowsSelf, MARKER } from './install.mjs';
import { smoothMode, progressRatio, isNestedScroller, LENIS_OPTIONS } from './platform-scroll.mjs';

const page = (body = '<p>x</p>', head = '') => `<!doctype html><html lang="de"><head>${head}</head><body>${body}</body></html>`;

test('injects stylesheet and module once, before </head>, with a depth-correct path', () => {
  const once = injectTags(page(), 'business/kette-b2b.html');
  assert.equal(once.match(new RegExp(MARKER, 'g')).length, 2);
  assert.ok(once.indexOf(MARKER) < once.indexOf('</head>'));
  assert.equal(injectTags(once, 'business/kette-b2b.html'), once);
  assert.match(tagsFor('uebersicht.html'), /href="\.\/brand\/scroll\/platform-scroll\.css"/);
  assert.match(tagsFor('angebot/x/index.html'), /src="\.\.\/\.\.\/brand\/scroll\/platform-scroll\.mjs"/);
  assert.throws(() => injectTags('<html><body></body></html>', 'a.html'), /no <\/head>/);
});

test('skips pinned upstream sources, 3D templates, the homepage and pages with their own scroll engine', () => {
  assert.equal(shouldInstall('index.html', page()), false);
  assert.equal(shouldInstall('frontend-studio/index.html', page()), false);
  assert.equal(shouldInstall('design-engine/templates/merge/index.html', page()), false);
  assert.equal(shouldInstall('design/vorlagen/kinosaal/index.html', page()), false);
  assert.equal(shouldInstall('business/x.html', page('', '<script src="lenis.min.js"></script>')), false);
  assert.equal(shouldInstall('business/x.html', page('<div data-scroll-container></div>')), false);
  assert.equal(shouldInstall('frozen.html', page('', '<meta http-equiv="refresh" content="0;url=./">')), false);
  assert.equal(shouldInstall('business/x.html', page()), true);
});

test('never weakens a page CSP: only installs where same-origin script and style are already allowed', () => {
  const csp = (c) => page('', `<meta http-equiv="Content-Security-Policy" content="${c}">`);
  assert.equal(cspAllowsSelf(page()), true);
  assert.equal(cspAllowsSelf(csp("default-src 'none'; script-src 'self'; style-src 'self'")), true);
  assert.equal(cspAllowsSelf(csp("default-src 'self'")), true);
  assert.equal(cspAllowsSelf(csp("default-src 'none'; style-src 'self'; img-src 'self'")), false);
  assert.equal(cspAllowsSelf(csp("default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'")), false);
  assert.equal(shouldInstall('design/leistung-web.html', csp("default-src 'none'; style-src 'self'")), false);
});

test('install copies the runtime and wires eligible pages only', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scroll-'));
  try {
    assert.throws(() => install(dir), /lenis\.min\.js missing/);
    mkdirSync(join(dir, 'cinematic-assets/tsrow'), { recursive: true });
    writeFileSync(join(dir, 'cinematic-assets/tsrow/lenis.min.js'), 'globalThis.Lenis=class{}');
    mkdirSync(join(dir, 'business'));
    mkdirSync(join(dir, 'frontend-studio'));
    writeFileSync(join(dir, 'index.html'), page());
    writeFileSync(join(dir, 'business/a.html'), page());
    writeFileSync(join(dir, 'frontend-studio/index.html'), page());
    const done = install(dir);
    assert.deepEqual(done, [join('business', 'a.html')]);
    for (const f of ['platform-scroll.mjs', 'platform-scroll.css']) assert.ok(existsSync(join(dir, 'brand/scroll', f)), f);
    assert.ok(readFileSync(join(dir, 'business/a.html'), 'utf8').includes(MARKER));
    assert.ok(!readFileSync(join(dir, 'index.html'), 'utf8').includes(MARKER));
    assert.deepEqual(install(dir), done, 'idempotent');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('reduced motion, touch-only devices, opt-out and own engines always keep native scrolling', () => {
  assert.equal(smoothMode({}), 'smooth');
  assert.equal(smoothMode({ reduced: true }), 'native');
  assert.equal(smoothMode({ finePointer: false }), 'native');
  assert.equal(smoothMode({ ownEngine: true }), 'native');
  assert.equal(smoothMode({ optOut: true }), 'native');
  assert.equal(LENIS_OPTIONS.smoothWheel, true);
  assert.equal(LENIS_OPTIONS.orientation, 'vertical');
});

test('nested scroll areas, form controls and canvases keep their own wheel handling', () => {
  const view = { getComputedStyle: (n) => ({ overflowY: n.oy }) };
  const el = (o) => ({ nodeType: 1, tagName: 'DIV', hasAttribute: () => false, scrollHeight: 500, clientHeight: 200, ...o });
  assert.equal(isNestedScroller(el({ oy: 'auto' }), view), true);
  assert.equal(isNestedScroller(el({ oy: 'auto', scrollHeight: 200 }), view), false);
  assert.equal(isNestedScroller(el({ oy: 'visible' }), view), false);
  assert.equal(isNestedScroller(el({ tagName: 'TEXTAREA' }), view), true);
  assert.equal(isNestedScroller(el({ tagName: 'CANVAS' }), view), true);
  assert.equal(isNestedScroller(null, view), false);
});

test('progress ratio is clamped and safe for pages that fit the viewport', () => {
  assert.equal(progressRatio(0, 900, 900), 0);
  assert.equal(progressRatio(450, 1800, 900), 0.5);
  assert.equal(progressRatio(5000, 1800, 900), 1);
  assert.equal(progressRatio(-10, 1800, 900), 0);
});
