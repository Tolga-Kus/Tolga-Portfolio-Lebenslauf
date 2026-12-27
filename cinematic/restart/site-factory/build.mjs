// Builds the site factory demo pages and publishes the DESIGN.md files. Fails on any quality finding.
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {BRANCHES,contrastReport} from './tokens.mjs';
import {renderSite} from './site.mjs';
import {assertQuality} from './quality.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Overview in the platform visual system (tokens/fonts of menu-assets/menu.css, as on uebersicht.html).
const OVERVIEW_CSS=`@font-face{font-family:'MX Grotesk';font-weight:300 700;font-display:swap;src:url(../menu-assets/fonts/space-grotesk.woff2) format('woff2')}@font-face{font-family:'MX Wide';font-weight:700;font-display:swap;src:url(../menu-assets/fonts/syncopate-700.woff2) format('woff2')}
:root{color-scheme:dark;--bg:#07090d;--panel:#0e131b;--line:#232d3b;--line-hi:#3a4a5e;--ink:#f2f5f0;--muted:#9fadbd;--lime:#c8ff00;--ease:cubic-bezier(.16,1,.3,1)}
*{box-sizing:border-box}html{background:var(--bg)}body{margin:0;min-height:100vh;min-height:100dvh;background:radial-gradient(ellipse at 80% -10%,#c8ff0012,transparent 50%),var(--bg);color:var(--ink);font:300 1.05rem/1.6 'MX Grotesk',system-ui,sans-serif}
a{color:inherit}main{max-width:1180px;margin:0 auto;padding:clamp(72px,12vw,140px) clamp(18px,4vw,56px) clamp(48px,8vw,96px)}
.eyebrow{font:700 12px/1 'MX Grotesk',system-ui,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--lime);margin:0}
h1{font:700 clamp(32px,5.4vw,76px)/.98 'MX Wide','MX Grotesk',system-ui,sans-serif;text-transform:uppercase;letter-spacing:-.02em;margin:16px 0 22px}
.lead{max-width:62ch;color:var(--muted);font-size:clamp(1rem,.95rem + .3vw,1.2rem);margin:0 0 clamp(36px,6vw,64px)}
ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px}
li{position:relative;display:flex;flex-direction:column;gap:14px;padding:26px 24px 22px;background:var(--panel);border:1px solid var(--line);border-radius:18px;transition:border-color .25s,transform .4s var(--ease)}
li:hover,li:focus-within{border-color:var(--line-hi);transform:translateY(-3px)}
li .name{font:700 clamp(1.3rem,1.1rem + .8vw,1.8rem)/1.1 'MX Grotesk',system-ui,sans-serif;text-decoration:none;letter-spacing:-.02em}
li .name:after{content:"";position:absolute;inset:0;border-radius:18px}li .name:focus-visible{outline:none}li:has(.name:focus-visible){outline:2px solid var(--lime);outline-offset:3px}
li .meta{display:flex;flex-wrap:wrap;gap:10px;align-items:center;color:var(--muted);font-size:.92rem}
li .doc{position:relative;z-index:1;padding:6px 12px;border:1px solid var(--line-hi);border-radius:999px;text-decoration:none;font-weight:500}
li .doc:hover,li .doc:focus-visible{border-color:var(--lime);color:var(--lime);outline:none}
.back{display:inline-block;margin-top:clamp(36px,6vw,56px);color:var(--muted)}.back:hover{color:var(--lime)}
@media (prefers-reduced-motion:reduce){li{transition:none}li:hover,li:focus-within{transform:none}}`;

function overview(){
 const cards=Object.entries(BRANCHES).map(([id,b])=>`<li><a class="name" href="./${id}.html">${esc(b.name)}</a><span class="meta"><a class="doc" href="./design/${id}.design.md">DESIGN.md</a> Kontrast min. ${Math.min(...contrastReport(id).map(r=>r.ratio))}:1</span></li>`).join('');
 return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src 'self'"><title>Website-Fabrik · Vorlagen</title><style>${OVERVIEW_CSS}</style></head><body><main><p class="eyebrow">MASCHINE OS · Website-Fabrik</p><h1>Website-Fabrik</h1><p class="lead">Drei Branchen-Vorlagen. Jede folgt ihrer DESIGN.md und hat die Qualitätsprüfung bestanden (Struktur, Barrierefreiheit, nur lokale Ressourcen, nur Token-Farben, reduzierte Bewegung, keine behaupteten Bewertungen). Alle Texte sind Beispieltexte.</p><ul>${cards}</ul><p><a class="back" href="../">Zurück zur Startseite</a></p></main></body></html>`;
}

export async function buildSiteFactory(out){
 await mkdir(resolve(out,'design'),{recursive:true});
 for(const id of Object.keys(BRANCHES)){
  const html=renderSite(id);
  assertQuality(html,id,id);
  await writeFile(resolve(out,`${id}.html`),html,'utf8');
  await copyFile(resolve(here,'design',`${id}.design.md`),resolve(out,'design',`${id}.design.md`));
 }
 await writeFile(resolve(out,'index.html'),overview(),'utf8');
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await buildSiteFactory(resolve(process.argv[2]||'public/site-factory'));
