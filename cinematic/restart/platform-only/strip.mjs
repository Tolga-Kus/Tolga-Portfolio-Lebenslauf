// Platform-only publish (owner 18.12.2026): the preview site is the MASCHINE OS business platform, not the personal
// portfolio. Removes the personal pages (3D office, virtual desktop, studies, original portfolio, project worlds) from
// the published output and every link to them. Runs last in build.sh; fails the build if any reference survives.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'

export const PERSONAL_PATHS = Object.freeze([
  'workspace/', 'drive/', 'gallery/', 'showcase/', 'spatial/',
  'portfolio.html', 'experience.html', 'studio.html', 'lab/studium.html', 'lab/beatbox.html', 'lab/beatbox.mjs',
  // embeds the personal virtual desktop inside its laptop
  'design/immersive-media.html', 'design/immersive-detail.mjs',
])
/** shared assets that lived inside the 3D office folder (site icon, homepage hero styles) move to brand/ first */
const MOVED = Object.freeze({ 'maschine.svg': 'brand/maschine.svg', 'entry.css': 'brand/entry.css' })

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const TARGET = `(?:(?:\\.\\./)+|\\./|/)?(?:${PERSONAL_PATHS.map(esc).join('|')})`
const LINK = new RegExp(`<a\\b[^>]*\\bhref=["']${TARGET}[^"']*["'][^>]*>[\\s\\S]*?</a>`, 'g')
const REF = new RegExp(`(?:href|src)=["']${TARGET}`)

/** remove the element that opens at `start` (tag name `tag`) including its balanced subtree */
function cutElement(html, start, tag) {
  const re = new RegExp(`<${tag}\\b|</${tag}>`, 'g')
  re.lastIndex = start
  let depth = 0
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0].startsWith('</') ? -1 : 1
    if (depth === 0) return html.slice(0, start) + html.slice(m.index + m[0].length)
  }
  throw new Error(`unbalanced <${tag}> at ${start}`)
}

export function stripHtml(html) {
  let out = html.replace(/((?:\.\.\/)+|\.\/|\/)?workspace\/(maschine\.svg|entry\.css)/g, (_m, pre, f) => `${pre ?? ''}${MOVED[f]}`)
  // the homepage section that only promotes the personal worlds, and the hero jump link to it
  for (let i = out.search(/<section\b[^>]*\bid="arbeitswelt"/); i !== -1; i = out.search(/<section\b[^>]*\bid="arbeitswelt"/)) out = cutElement(out, i, 'section')
  out = out.replace(/<a\b[^>]*\bhref="#arbeitswelt"[^>]*>[\s\S]*?<\/a>/g, '')
  out = out.replace(LINK, '')
  // containers left empty by the removal
  let prev
  do {
    prev = out
    out = out
      .replace(/<details\b[^>]*>\s*<summary\b[^>]*>[^<]*<\/summary>\s*<\/details>/g, '')
      .replace(/<li\b[^>]*>\s*<\/li>/g, '')
      .replace(/<div class="mos-nav-workspace">\s*<\/div>/g, '')
  } while (out !== prev)
  return out
}

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* files(p)
    else yield p
  }
}

export function platformOnly(publicDir) {
  mkdirSync(join(publicDir, 'brand'), { recursive: true })
  for (const [from, to] of Object.entries(MOVED)) {
    const src = join(publicDir, 'workspace', from)
    if (!existsSync(src)) throw new Error(`platform-only: shared asset missing: workspace/${from}`)
    copyFileSync(src, join(publicDir, to))
  }
  for (const p of PERSONAL_PATHS) rmSync(join(publicDir, p), { recursive: true, force: true })
  const left = []
  for (const f of files(publicDir)) {
    if (!f.endsWith('.html')) continue
    const before = readFileSync(f, 'utf8')
    const after = stripHtml(before)
    if (after !== before) writeFileSync(f, after)
    if (REF.test(after)) left.push(relative(publicDir, f))
  }
  for (const p of PERSONAL_PATHS) if (existsSync(join(publicDir, p))) left.push(`still published: ${p}`)
  if (left.length) throw new Error(`platform-only: personal references left in ${left.join(', ')}`)
}

if (import.meta.url === `file://${process.argv[1]}`) {
  platformOnly(process.argv[2] ?? 'public')
  console.log('platform-only: personal pages and links removed')
}
