import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install, injectTag, TAG } from './install.mjs';
import {crewMode, waves} from './mobile.mjs';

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
    for (const f of ['init.mjs', 'mobile.mjs', 'mobile.css', 'vendor/index.js', 'vendor/chunk-Y3UOZC6C.js', 'vendor/LICENSE']) {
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

test('desktop remains original and coarse pointer or compact viewport uses mobile illustration', () => {
  assert.equal(crewMode({width:1440,fine:true}), 'desktop');
  assert.equal(crewMode({width:390,fine:false}), 'mobile');
  assert.equal(crewMode({width:1024,fine:false}), 'mobile');
  assert.equal(crewMode({width:390,fine:true}), 'mobile');
});
test('reduced motion and opt-out always take priority, all twenty roles in five waves', () => {
  assert.equal(crewMode({width:1440,fine:true,reduced:true}), 'off');
  assert.equal(crewMode({width:390,fine:false,optedOut:true}), 'off');
  const all=Array.from({length:20},(_,i)=>'Role '+i);
  assert.deepEqual(waves(all).map(x=>x.length),[4,4,4,4,4]);
  assert.deepEqual(waves(all).flat(),all);
});
