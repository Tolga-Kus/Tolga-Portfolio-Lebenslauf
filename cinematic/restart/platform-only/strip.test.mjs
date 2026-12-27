import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripHtml, platformOnly, personalToRestore } from './strip.mjs'

test('removes personal links and the arbeitswelt section, keeps platform links', () => {
  const html = '<nav><a href="./business/">Leistungen</a><details><summary>Arbeitswelten &amp; Portfolio</summary><a href="./workspace/">3D</a><a href="./lab/studium.html">Studium</a></details></nav>'
    + '<div class="mos-hero-projects"><a href="./jarvis/">Jarvis</a><a href="#arbeitswelt">Welt</a></div>'
    + '<section class="x" id="arbeitswelt"><div><section><a href="./workspace/desktop.html">PC</a></section></div></section><footer><a href="../portfolio.html#a">P</a><a href="./lab/learning-pilot.html">Lernraum</a><a href="./design/logistics-experience.html">L</a></footer>'
  const out = stripHtml(html)
  assert.equal(out, '<nav><a href="./business/">Leistungen</a></nav><div class="mos-hero-projects"><a href="./jarvis/">Jarvis</a></div><footer><a href="./lab/learning-pilot.html">Lernraum</a><a href="./design/logistics-experience.html">L</a></footer>')
})

test('rewrites the shared icon and hero styles to brand/', () => {
  assert.equal(stripHtml('<link rel="icon" href="../workspace/maschine.svg"><link rel="stylesheet" href="./workspace/entry.css">'),
    '<link rel="icon" href="../brand/maschine.svg"><link rel="stylesheet" href="./brand/entry.css">')
})

test('platformOnly deletes personal pages, moves shared assets and verifies nothing is left', () => {
  const dir = mkdtempSync(join(tmpdir(), 'po-'))
  mkdirSync(join(dir, 'workspace')); mkdirSync(join(dir, 'lab'))
  writeFileSync(join(dir, 'workspace/maschine.svg'), '<svg/>'); writeFileSync(join(dir, 'workspace/entry.css'), 'a{}')
  writeFileSync(join(dir, 'lab/studium.html'), 'x'); writeFileSync(join(dir, 'lab/learning-pilot.html'), 'keep')
  writeFileSync(join(dir, 'portfolio.html'), 'x')
  writeFileSync(join(dir, 'index.html'), '<link rel="icon" href="./workspace/maschine.svg"><a href="./portfolio.html">P</a><a href="./customer/">C</a>')
  platformOnly(dir)
  assert.equal(existsSync(join(dir, 'workspace')), false)
  assert.equal(existsSync(join(dir, 'portfolio.html')), false)
  assert.equal(existsSync(join(dir, 'lab/studium.html')), false)
  assert.equal(readFileSync(join(dir, 'lab/learning-pilot.html'), 'utf8'), 'keep')
  assert.equal(readFileSync(join(dir, 'brand/maschine.svg'), 'utf8'), '<svg/>')
  assert.equal(readFileSync(join(dir, 'index.html'), 'utf8'), '<link rel="icon" href="./brand/maschine.svg"><a href="./customer/">C</a>')
})

test('removes same-folder relative links that resolve to a personal page', () => {
  const lab = '<nav><a href="./studium.html">Lernprojekte</a><a href="../programs/website-builder.html">Web</a></nav>'
  assert.equal(stripHtml(lab, 'lab/learning-pilot.html'), '<nav><a href="../programs/website-builder.html">Web</a></nav>')
  const design = '<nav><a href="../">Start</a> · <a href="immersive-media.html?x=1#y">Welt</a></nav>'
  assert.equal(stripHtml(design, 'design/visual-dashboards.html'), '<nav><a href="../">Start</a> · </nav>')
  // a same-named file elsewhere is not personal and stays
  assert.equal(stripHtml('<a href="./studium.html">S</a>', 'business/index.html'), '<a href="./studium.html">S</a>')
})

test('platformOnly fails when a relative reference to a personal page survives', () => {
  const dir = mkdtempSync(join(tmpdir(), 'po-'))
  mkdirSync(join(dir, 'workspace')); mkdirSync(join(dir, 'lab'))
  writeFileSync(join(dir, 'workspace/maschine.svg'), '<svg/>'); writeFileSync(join(dir, 'workspace/entry.css'), 'a{}')
  writeFileSync(join(dir, 'lab/studium.html'), 'x')
  writeFileSync(join(dir, 'lab/learning-pilot.html'), '<a href="./studium.html">S</a><iframe src="studium.html"></iframe>')
  assert.throws(() => platformOnly(dir), /lab\/learning-pilot\.html/)
})

test('platformOnly fails closed when a shared asset is missing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'po-'))
  writeFileSync(join(dir, 'index.html'), '<p>x</p>')
  assert.throws(() => platformOnly(dir), /shared asset missing/)
})

test('a re-run restores only the tracked personal sources that the previous publish deleted', () => {
  const deleted = ['public/design/immersive-detail.mjs', 'public/design/immersive-media.html', 'public/programs/crm.html', 'public/lab/studium.html']
  assert.deepEqual(personalToRestore(deleted), ['public/design/immersive-detail.mjs', 'public/design/immersive-media.html', 'public/lab/studium.html'])
  assert.deepEqual(personalToRestore([]), [])
})
