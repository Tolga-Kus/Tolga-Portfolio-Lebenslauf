import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install, injectTag, TAG } from './install.mjs';

test('injects the intro once, right before </body>', () => {
  const once = injectTag('<html><body><p>x</p></body></html>');
  assert.equal(once, `<html><body><p>x</p>${TAG}</body></html>`);
  assert.equal(injectTag(once), once);
  assert.throws(() => injectTag('<html>'), /no <\/body>/);
});

test('copies vendor files with the MIT licence and wires the homepage', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crew-'));
  try {
    writeFileSync(join(dir, 'index.html'), '<html><body></body></html>');
    install(dir);
    for (const f of ['init.mjs', 'vendor/index.js', 'vendor/chunk-Y3UOZC6C.js', 'vendor/LICENSE']) {
      assert.ok(existsSync(join(dir, 'brand/crew', f)), f);
    }
    assert.match(readFileSync(join(dir, 'brand/crew/vendor/LICENSE'), 'utf8'), /MIT License/);
    assert.ok(readFileSync(join(dir, 'index.html'), 'utf8').includes(TAG));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('vendored code makes no network or storage calls', () => {
  const src = readFileSync(new URL('./vendor/chunk-Y3UOZC6C.js', import.meta.url), 'utf8');
  for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'eval(', 'new Function', 'localStorage', 'document.cookie']) {
    assert.ok(!src.includes(bad), bad);
  }
});

test('automated browsers skip the intro unless ?crew forces it', () => {
  const init = readFileSync(new URL('./init.mjs', import.meta.url), 'utf8');
  assert.match(init, /navigator\.webdriver && !forced/);
});
