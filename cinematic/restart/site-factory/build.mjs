// Builds the site factory demo pages and publishes the DESIGN.md files. Fails on any quality finding.
import {mkdir,writeFile,copyFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {BRANCHES,contrastReport} from './tokens.mjs';
import {renderSite} from './site.mjs';
import {assertQuality} from './quality.mjs';

const here=dirname(fileURLToPath(import.meta.url));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

function overview(){
 const cards=Object.entries(BRANCHES).map(([id,b])=>`<li><a href="./${id}.html">${esc(b.name)}</a> · <a href="./design/${id}.design.md">DESIGN.md</a> · Kontrast min. ${Math.min(...contrastReport(id).map(r=>r.ratio))}:1</li>`).join('');
 return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Website-Fabrik · Vorlagen</title><style>body{margin:0;font:1.05rem/1.6 'Avenir Next','Segoe UI',Helvetica,Arial,sans-serif;padding:clamp(1.5rem,5vw,4rem)}h1{font-size:clamp(2rem,1rem + 4vw,3.6rem);margin:0 0 1rem}li{margin:.6rem 0}</style></head><body><main><h1>Website-Fabrik</h1><p>Drei Branchen-Vorlagen. Jede folgt ihrer DESIGN.md und hat die Qualitätsprüfung bestanden (Struktur, Barrierefreiheit, nur lokale Ressourcen, nur Token-Farben, reduzierte Bewegung, keine behaupteten Bewertungen). Alle Texte sind Beispieltexte.</p><ul>${cards}</ul><p><a href="../demo/">Universe-Vorlage: Live-Demos (nicht veröffentlicht)</a></p><p><a href="../">Zurück zur Startseite</a></p></main></body></html>`;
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
