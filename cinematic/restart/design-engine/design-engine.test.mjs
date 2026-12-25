import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { aliasFaces, externalRequests, fontName, photoName, rewrite } from './import.mjs';
import { askOwner, build, sections, serialize, tokens, REGISTRY_FILE } from './registry.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR = join(HERE, 'vendor');
const lock = JSON.parse(readFileSync(join(HERE, 'sources.lock.json'), 'utf8'));

test('every source is pinned to a full commit and a sha256', () => {
  assert.equal(lock.sources.length, 15);
  for (const s of lock.sources) {
    assert.match(s.commit, /^[0-9a-f]{40}$/, s.id);
    assert.match(s.sha256, /^[0-9a-f]{64}$/, s.id);
    assert.equal(s.license, 'MIT', s.id);
  }
});

test('photoName and fontName are stable and readable', () => {
  const photo = 'https://images.unsplash.com/photo-1595966211451-135760c0e4b6?ixid=abc&amp;fit=crop&amp;w=570&amp;q=60';
  assert.equal(photoName(photo), 'photo-1595966211451-135760c0e4b6-w570.webp');
  assert.throws(() => photoName('https://images.unsplash.com/profile.png'));
  const font = 'https://fonts.gstatic.com/s/geist/v5/gyByhwUxId8gMEwcGFU.woff2';
  assert.match(fontName(font), /^geist-v5-[0-9a-f]{10}\.woff2$/);
  assert.equal(fontName(font), fontName(font));
});

test('externalRequests finds loaded resources but ignores plain links', () => {
  const html = '<a href="https://8b.com/">8B</a><img src="https://x.test/a.jpg"><link rel="preload" href="https://f.test/a.woff2"><style>a{background:url(https://x.test/b.png)}</style>';
  assert.equal(externalRequests(html).length, 3);
  assert.deepEqual(externalRequests('<a href="https://8b.com/">8B</a><img src="img/a.webp">'), []);
});

test('rewrite swaps every URL and drops the font preconnect hint', () => {
  const html = '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<img src="https://u.test/p?a=1&amp;w=2"><img src="https://u.test/p?a=1&amp;w=2">';
  const out = rewrite(html, { 'https://u.test/p?a=1&amp;w=2': 'img/p.webp' });
  assert.equal(out, '<img src="img/p.webp"><img src="img/p.webp">');
});

test('aliasFaces renames free fonts to the replaced Typekit families and fails on a missing family', () => {
  const css = "@font-face { font-family: 'Host Grotesk'; src: url(../../fonts/h.woff2); }";
  assert.equal(aliasFaces(css, { 'nimbus-sans': 'Host Grotesk' }), "@font-face { font-family: 'nimbus-sans'; src: url(../../fonts/h.woff2); }");
  assert.throws(() => aliasFaces(css, { tenon: 'Instrument Sans' }), /no imported faces/);
});

test('sections, tokens and owner facts parse from 8b markup', () => {
  const html = '<section id="top" data-8b-section="opening"><h1>Hi <em>there</em></h1><img src="img/a.webp" data-8b-motion="tear tint"></section><section data-8b-section="contact"><a data-8b-placeholder="phone"></a></section>';
  assert.deepEqual(sections(html), [
    { id: 'opening', anchor: 'top', role: 'hook', headline: 'Hi there', motions: ['tear', 'tint'], photos: 1, placeholders: [] },
    { id: 'contact', anchor: null, role: 'kontakt', headline: '', motions: [], photos: 0, placeholders: ['phone'] },
  ]);
  assert.throws(() => sections('<div data-8b-section="mystery"></div>'), /no semantic role/);
  const t = tokens('<style data-8b-part="tokens">:root{--color-1: #FFF;--color-2:#000;--color-3:#111;--color-4:#222;--font-1: "Geist", Arial;}</style>');
  assert.deepEqual(t, { colors: { '--color-1': '#fff', '--color-2': '#000', '--color-3': '#111', '--color-4': '#222' }, fonts: [{ token: '--font-1', family: 'Geist' }] });
  assert.deepEqual(askOwner('## Ask the owner for\nAll demo text:\n- Prices: £68 (cut, prices).\n- Team: four people\n## Known limits\n- x'), [
    { topic: 'Prices', scope: ['cut', 'prices'] },
    { topic: 'Team', scope: [] },
  ]);
  assert.throws(() => askOwner('# no list'), /Ask the owner/);
});

test('registry.json matches the vendored templates', () => {
  assert.equal(readFileSync(REGISTRY_FILE, 'utf8'), serialize(build()));
  const r = build();
  assert.equal(r.templates.length, 12);
  assert.ok(r.templates.every((t) => t.sections.length >= 10 && t.facts.length >= 5));
  for (const role of ['hook', 'leistungen', 'beweis', 'ablauf', 'preise', 'faq', 'kontakt']) assert.ok(r.roles[role]?.length, role);
});

test('vendored pages make no third-party request and keep their licence duties', () => {
  for (const t of lock.sources.filter((s) => s.kind === 'template')) {
    const dir = join(VENDOR, 'templates', t.id);
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.deepEqual(externalRequests(html), [], t.id);
    assert.match(html, /Copyright \(c\) 2026 8B/, t.id);
    assert.match(html, /<meta name="generator"/, t.id);
    assert.match(html, /Design: 8B|>8B</, t.id);
    for (const f of ['LICENSE', 'CREDITS.md', 'AGENTS.md', 'preview.jpg']) assert.ok(existsSync(join(dir, f)), `${t.id}/${f}`);
    for (const m of html.matchAll(/(?:src|href)="((?:img|\.\.\/\.\.\/fonts)\/[^"]+)"/g)) assert.ok(existsSync(join(dir, m[1])), m[1]);
  }
  for (const e of ['grid-preview', 'column-scroll']) {
    const dir = join(VENDOR, 'effects', e);
    const html = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.deepEqual(externalRequests(html), [], e);
    assert.doesNotMatch(html, /typekit/, e);
    const css = readdirSync(dir).filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, f), 'utf8')).join('');
    assert.doesNotMatch(css, /url\(["']?https?:/, e);
    for (const m of css.matchAll(/url\(["']?(\.\.\/\.\.\/fonts\/[^"')]+)/g)) assert.ok(existsSync(join(dir, m[1])), m[1]);
  }
});

test('served effect copies get the overflow / dead-HMR patch once, vendor files stay untouched', async () => {
  const { mkdtempSync, cpSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { patchServedEffects, EFFECT_PATCHES } = await import('./install.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'mos-effects-'));
  try {
    cpSync(join(VENDOR, 'effects'), join(dir, 'effects'), { recursive: true });
    patchServedEffects(dir);
    patchServedEffects(dir);
    for (const [id, tag] of Object.entries(EFFECT_PATCHES)) {
      const served = readFileSync(join(dir, 'effects', id, 'index.html'), 'utf8');
      assert.equal(served.split(tag).length - 1, 1, id);
      assert.ok(served.indexOf(tag) < served.search(/<script[^>]+src=/), `${id}: patch must run before the demo bundle`);
      assert.doesNotMatch(readFileSync(join(VENDOR, 'effects', id, 'index.html'), 'utf8'), /data-mos-patch/, id);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// Independent, direct-link-only static work samples. Network effects are never permitted.
test('Direct-link previews are non-indexed, offline and unlisted', async () => {
  const {createHash}=await import('node:crypto');
  const installer=readFileSync(join(HERE,'install.mjs'),'utf8');
  const studio=readFileSync(join(HERE,'studio','index.template.html'),'utf8');
  for(const name of ['multiplexo-preview.html','multiplexo-invoice-preview.html','kuwezu-preview.html','alpine-preview.html','ceogpt-preview.html','europamaut-preview.html','cesarz-preview.html','contective-preview.html','webstra-preview.html','genup-preview.html','westermann-preview.html','sherpa-preview.html','erfolgsazubi-preview.html','onedot-preview.html','synatix-preview.html','nextstrategy-preview.html','welo-preview.html']){
    const html=readFileSync(join(HERE,'studio',name),'utf8');
    assert.match(html,/<meta name="robots" content="noindex, nofollow(?:, noarchive)?">/);
    assert.match(html,/connect-src 'none'/);assert.match(html,/form-action 'none'/);
    assert.doesNotMatch(html,/<(?:iframe|object|embed)\b|<(?:script|img|link)\b[^>]*(?:src|href)="https?:/i);
    const forms=[...html.matchAll(/<form\b[^>]*>/gi)].map(m=>m[0]);
    assert.deepEqual(forms,name==='contective-preview.html'?['<form id="briefing">']:[]);
    if(forms.length)assert.match(html,/addEventListener\('submit',e=>\{\s*e.preventDefault\(\)/);
    assert.doesNotMatch(html,/<a\b[^>]*href="(?:https?:|mailto:|tel:)/i);
    const policy=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
    const scripts=[...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
    assert.ok(scripts.length>0);assert.doesNotMatch(policy,/script-src[^;]*unsafe-inline/);
    const visibleMarkup=html.replace(/<script[^>]*>[\s\S]*?<\/script>/g,'');
    for(const script of scripts)assert.ok(!visibleMarkup.includes(script[1]),name+' must not duplicate script source into visible markup');
    for(const button of html.matchAll(/<button\b[^>]*>([\s\S]*?)<\/button>/gi))assert.ok(button[1].length<=200,name+' must have a bounded readable label');
    if(name==='ceogpt-preview.html')assert.match(html,/<button id="export" type="button">JSON lokal herunterladen<\/button>/);
    if(['genup-preview.html','sherpa-preview.html','erfolgsazubi-preview.html','synatix-preview.html','nextstrategy-preview.html'].includes(name)){
      const styles=[...visibleMarkup.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)];
      assert.equal(styles.length,1);assert.ok(policy.includes("'sha256-"+createHash('sha256').update(styles[0][1]).digest('base64')+"'"));
    }
    if(name==='webstra-preview.html'){
      assert.match(html,/<button type="button" id="download" class="primary">JSON lokal herunterladen<\/button>/);
      const styles=[...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)];
      assert.equal(styles.length,1);assert.ok(policy.includes("'sha256-"+createHash('sha256').update(styles[0][1]).digest('base64')+"'"));
    }
    for(const script of scripts)assert.ok(policy.includes("'sha256-"+createHash('sha256').update(script[1]).digest('base64')+"'"));
    assert.ok(installer.includes(name));assert.ok(!studio.includes(name));
  }
});

// Avelune is deliberately a separate, four-page exact allowlist; the single-document gate above stays unchanged.
test('Avelune direct-link routes and assets are exact, offline and accessible', async()=>{
 const {createHash}=await import('node:crypto');
 const root=join(HERE,'studio','avelune');
 const manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
 const pages=['index.html','leistungen.html','beratung.html','ergebnis.html'];
 const names=[...pages,'style.css','app.js','motion.js','crew.js','portrait.svg'];
 assert.equal(manifest.route,'/frontend-studio/prospect/avelune/');
 assert.deepEqual(Object.keys(manifest.assets).sort(),[...names].sort());
 assert.deepEqual(readdirSync(root).sort(),[...names,'manifest.json'].sort());
 const read=name=>readFileSync(join(root,name),'utf8');
 const digest=(s,enc='hex')=>createHash('sha256').update(s).digest(enc);
 const sri=name=>'sha256-'+digest(read(name),'base64');
 for(const name of names){const bytes=readFileSync(join(root,name));assert.equal(manifest.assets[name].sha256,digest(bytes));assert.equal(manifest.assets[name].bytes,bytes.byteLength);}
 const allowedLinks=new Set([...pages,'#main-content','beratung.html?service=cut','beratung.html?service=color','beratung.html?service=ritual']);
 for(const name of pages){
  const html=read(name);assert.match(html,/<meta name="robots" content="noindex, nofollow, noarchive">/);
  assert.match(html,/<meta name="referrer" content="no-referrer">/);
  const csp=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for(const rule of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'","style-src 'self'","img-src 'self'"])assert.ok(csp.includes(rule));
  assert.ok(csp.includes("script-src '"+sri('app.js')+"' '"+sri('motion.js')+"'"+(name==='index.html'?" '"+sri('crew.js')+"'":"")));assert.doesNotMatch(csp,/script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(html,/<(?:form|iframe|object|embed)\b|\sstyle=|\son[a-z]+=|<(?:a|script|link|img)\b[^>]*(?:src|href)="(?:https?:|mailto:|tel:)/i);
  assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
  assert.match(html,/<a[^>]*href="#main-content"[^>]*>/);assert.match(html,/<main[^>]*id="main-content"/);
  for(const link of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/gi))assert.ok(allowedLinks.has(link[1]),name+' '+link[1]);
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)" integrity="([^"]+)"><\/script>/g)].map(m=>[m[1],m[2]]),[['app.js',sri('app.js')],['motion.js',sri('motion.js')],...(name==='index.html'?[['crew.js',sri('crew.js')]]:[])]);
  assert.match(html,/<link rel="stylesheet" href="style.css" integrity="[^"]+">/);assert.deepEqual([...html.matchAll(/<link\b[^>]*href="([^"]+)"[^>]*>/g)].map(m=>m[1]),['style.css','portrait.svg']);assert.ok(html.includes('integrity="'+sri('style.css')+'"'));
  const images=[...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(images,name==='index.html'?['portrait.svg']:[]);
 }
 assert.match(read('index.html'),/Alle 20 Rollennamen/);assert.match(read('crew.js'),/Rollen pausieren/);assert.match(read('leistungen.html'),/Das konkrete Problem/);assert.match(read('beratung.html'),/id="checkConfirmation"/);assert.match(read('ergebnis.html'),/Abnahme mit konkreten Fällen/);assert.match(read('ergebnis.html'),/Stoppbedingungen/);
 const css=read('style.css');assert.doesNotMatch(css,/url\(|@import/i);assert.match(css,/prefers-reduced-motion/);
 assert.doesNotMatch(read('portrait.svg'),/<(?:script|foreignObject|image|use)\b|\bon[a-z]+=|(?:href|src)="[^"]*"/i);
 assert.ok(!readFileSync(join(HERE,'studio','index.template.html'),'utf8').includes('avelune'));
});
// Searchfield is a separate exact four-page bundle. Do not loosen existing direct-link tests.
test('Camedia direct-link routes, resources and SRI are exact and offline',async()=>{
 const {createHash}=await import('node:crypto'),root=join(HERE,'studio','camedia'),manifest=JSON.parse(readFileSync(join(root,'manifest.json'),'utf8'));
 const pages=['index.html','audit.html','intent.html','report.html'],names=[...pages,'app.js','crew.js','style.css','search-art.svg'];
 assert.equal(manifest.route,'/frontend-studio/prospect/camedia/');assert.deepEqual(Object.keys(manifest.assets).sort(),[...names].sort());assert.deepEqual(readdirSync(root).sort(),[...names,'manifest.json'].sort());
 const read=name=>readFileSync(join(root,name),'utf8'),digest=(s,enc='hex')=>createHash('sha256').update(s).digest(enc),sri=name=>'sha256-'+digest(read(name),'base64');
 for(const name of names){const bytes=readFileSync(join(root,name));assert.equal(manifest.assets[name].sha256,digest(bytes));assert.equal(manifest.assets[name].bytes,bytes.byteLength);}
 const allowedLinks=new Set([...pages,'#main-content']);
 for(const name of pages){
  const html=read(name);assert.match(html,/<meta name="robots" content="noindex, nofollow, noarchive">/);assert.match(html,/<meta name="referrer" content="no-referrer">/);
  const csp=html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  for(const rule of ["default-src 'none'","connect-src 'none'","form-action 'none'","base-uri 'none'","object-src 'none'","style-src 'self'","img-src 'self'"])assert.ok(csp.includes(rule));
  assert.ok(csp.includes("script-src '"+sri('app.js')+"'"+(name==='index.html'?" '"+sri('crew.js')+"'":"")));
  assert.doesNotMatch(html,/<(?:form|iframe|object|embed)\b|\sstyle=|\son[a-z]+=|<(?:a|script|link|img)\b[^>]*(?:src|href)="(?:https?:|mailto:|tel:)/i);
  assert.equal((html.match(/aria-current="page"/g)||[]).length,1);assert.match(html,/<a[^>]*href="#main-content"[^>]*>/);assert.match(html,/<main[^>]*id="main-content"[^>]*tabindex="-1"/);
  for(const link of html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/gi))assert.ok(allowedLinks.has(link[1]),name+' '+link[1]);
  assert.deepEqual([...html.matchAll(/<script src="([^"]+)" integrity="([^"]+)"><\/script>/g)].map(m=>[m[1],m[2]]),[['app.js',sri('app.js')],...(name==='index.html'?[['crew.js',sri('crew.js')]]:[])]);
  assert.deepEqual([...html.matchAll(/<link\b[^>]*href="([^"]+)"[^>]*>/g)].map(m=>m[1]),['style.css','search-art.svg']);assert.ok(html.includes('integrity="'+sri('style.css')+'"'));
  const images=[...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(images,name==='index.html'?['search-art.svg']:[]);
 }
 assert.doesNotMatch(read('style.css'),/url\(|@import/i);assert.match(read('style.css'),/prefers-reduced-motion/);
 assert.doesNotMatch(read('search-art.svg'),/<(?:script|foreignObject|image|use)\b|\bon[a-z]+=|(?:href|src)="[^"]*"/i);
 assert.match(read('app.js'),/raw\.replaceAll\('src="papier\.svg"','data-source="papier\.svg"'\)/);
 assert.match(read('report.html'),/Stoppbedingungen/);assert.match(read('index.html'),/CAMEDIA/);
 assert.ok(!readFileSync(join(HERE,'studio','index.template.html'),'utf8').includes('camedia'));
});
