// Site factory renderer: one branch DESIGN.md (tokens) + content → one complete offline HTML page.
import {branch} from './tokens.mjs';
import {EXAMPLES} from './content.mjs';
import {appIntakeCss,appIntakeHtml} from './app-intake-hero.mjs';

const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CSP="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'";

function rootCss(t){
 const c=t.color;
 return `:root{--bg:${c.bg};--surface:${c.surface};--text:${c.text};--muted:${c.muted};--accent:${c.accent};--accent-text:${c.accentText};--line:${c.line};--display:${t.font.display};--body:${t.font.body};--radius:${t.radius};--dur:${t.motion.duration};--ease:${t.motion.ease};--hero:${t.scale.hero};--h2:${t.scale.h2};--fs:${t.scale.body}}`;
}
function baseCss(){
 return `*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:var(--bg);color:var(--text);font:400 var(--fs)/1.6 var(--body)}
a{color:inherit}a:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
.wrap{width:min(1180px,100% - 2.5rem);margin-inline:auto}.top{display:flex;justify-content:space-between;align-items:center;padding:1.2rem 0;border-bottom:1px solid var(--line)}
.top nav{display:flex;gap:1.2rem;flex-wrap:wrap}.top nav a{text-decoration:none;color:var(--muted)}.top nav a:hover{color:var(--text)}
.brand{font:700 1.1rem/1 var(--display);text-decoration:none}
.hero{display:grid;grid-template-columns:7fr 5fr;gap:clamp(1.5rem,4vw,4rem);align-items:center;padding:clamp(3rem,2rem + 5vw,7rem) 0}
.label{font:600 .78rem/1 var(--body);letter-spacing:.18em;color:var(--accent);margin:0 0 1rem}
h1{font:400 var(--hero)/.98 var(--display);letter-spacing:-.02em;margin:0 0 1.2rem}h2{font:400 var(--h2)/1.05 var(--display);letter-spacing:-.01em;margin:0 0 1.5rem}
.lead{color:var(--muted);max-width:40ch;margin:0 0 2rem}
.cta{display:inline-block;padding:.95rem 1.4rem;background:var(--accent);color:var(--accent-text);text-decoration:none;font-weight:700;border-radius:var(--radius);transition:transform var(--dur) var(--ease)}
.cta:hover{transform:translateY(-2px)}.cta:active{transform:translateY(1px)}
section{padding:clamp(3.5rem,2.5rem + 5vw,8rem) 0;border-top:1px solid var(--line)}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:1.5rem;counter-reset:s;padding:0;list-style:none}
.steps li{counter-increment:s;padding-top:1rem;border-top:2px solid var(--accent)}.steps li::before{content:counter(s,decimal-leading-zero);display:block;font:700 2.4rem/1 var(--display);color:var(--accent);margin-bottom:.6rem}
details{border-bottom:1px solid var(--line);padding:1rem 0}summary{cursor:pointer;font-weight:700}details p{color:var(--muted)}
.contact{display:grid;grid-template-columns:1fr 1fr;gap:2rem;align-items:start}.demo-service{background:var(--surface);padding:1rem 1.2rem;border:1px solid var(--line);border-radius:var(--radius);margin-bottom:.65rem;overflow-wrap:anywhere}.demo-service summary{min-height:44px;display:flex;align-items:center;gap:.45rem}.demo-service summary::before{content:"+";color:var(--accent);font-weight:700}.demo-service[open] summary::before{content:"−"}.demo-service ol{padding-left:1.2rem;color:var(--muted)}.note{color:var(--muted);font-size:.9rem}
footer{padding:2rem 0;border-top:1px solid var(--line);color:var(--muted);font-size:.9rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:1rem}
@media (max-width:820px){.hero,.contact{grid-template-columns:1fr}}@media (max-width:600px){.top nav a:not(:last-child){display:none}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.cta{transition:none}}`;
}
// Branch-specific service layouts (DESIGN.md §4): price table, bento, numbered grid.
const SERVICE_CSS={
 barber:`.price{width:100%;border-collapse:collapse}.price caption{text-align:left;caption-side:bottom;padding-top:1rem}.price td{padding:1rem 0;border-bottom:1px dotted var(--line)}.price td:last-child{text-align:right;color:var(--accent);font-variant-numeric:tabular-nums}`,
 praxis:`.bento{display:grid;grid-template-columns:2fr 1fr 1fr;gap:1rem}.bento article{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:1.5rem;box-shadow:0 1px 2px rgba(19,36,31,.06),0 12px 32px rgba(19,36,31,.06);transition:transform var(--dur) var(--ease)}.bento article:hover{transform:translateY(-2px)}.bento article:first-child{grid-row:span 2}.bento h3{margin:0 0 .5rem}@media (max-width:820px){.bento{grid-template-columns:1fr}.bento article:first-child{grid-row:auto}}@media (prefers-reduced-motion:reduce){.bento article{transition:none}}`,
 handwerk:`.grid4{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));border-top:1px solid var(--text);border-left:1px solid var(--text)}.grid4 article{padding:1.5rem;border-right:1px solid var(--text);border-bottom:1px solid var(--text);background:var(--surface)}.grid4 h3{margin:0 0 .5rem;text-transform:uppercase}.cta{box-shadow:4px 4px 0 var(--text)}`,
};
function services(id,list){
 if(id==='barber')return `<table class="price"><caption class="note">Beispielpreise — werden durch die echten Preise ersetzt.</caption><tbody>${list.map(([n,p])=>`<tr><td>${esc(n)}</td><td>${esc(p)}</td></tr>`).join('')}</tbody></table>`;
 const cls=id==='praxis'?'bento':'grid4';
 return `<div class="${cls}">${list.map(([n,d])=>`<article><h3>${esc(n)}</h3><p>${esc(d)}</p></article>`).join('')}</div>`;
}
function body(id,c){
 return `<header class="wrap top"><a class="brand" href="#start">${esc(c.brand)}</a><nav aria-label="Hauptnavigation"><a href="#leistungen">Leistungen</a><a href="#ablauf">Ablauf</a><a href="#fragen">Fragen</a><a href="#kontakt">Kontakt</a></nav></header>
<main id="start"><div class="wrap hero"><div><p class="label">${esc(c.label)}</p><h1>${esc(c.headline)}</h1><p class="lead">${esc(c.lead)}</p><a class="cta" href="#kontakt">${esc(c.cta)} · Demo</a></div>${appIntakeHtml({initial:c.initial,widgets:c.widgets})}</div>
<section id="leistungen"><div class="wrap"><h2>Leistungen</h2>${services(id,c.services)}</div></section>
<section id="ablauf"><div class="wrap"><h2>So läuft es ab</h2><ol class="steps">${c.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol></div></section>
<section id="fragen"><div class="wrap"><h2>Häufige Fragen</h2>${c.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div></section>
<section id="kontakt"><div class="wrap contact"><div><p class="label">INTERAKTIVE DESIGNSTUDIE</p><h2>Kontakt-Demo</h2><p class="lead">Wähle eine Beispielleistung, um den vorgesehenen Ablauf zu sehen. Keine Buchung, kein Versand und keine Dateneingabe.</p><p class="note">Kontaktweg, Adresse und Öffnungszeiten kommen später vom Kunden. Bitte keine persönlichen oder vertraulichen Angaben eingeben.</p></div><div aria-label="Beispielleistung auswählen">${c.services.map(([name])=>`<details class="demo-service" name="demo-service"><summary>${esc(name)}</summary><p>Beispielauswahl: <strong>${esc(name)}</strong></p><ol>${c.steps.map(step=>`<li>${esc(step)}</li>`).join('')}</ol><p class="note">Nur Ablaufvorschau – es wurde nichts angefragt oder reserviert.</p></details>`).join('')}</div></div></section></main>
<footer class="wrap"><span>${esc(c.brand)} · Designvorlage aus der MASCHINE OS Website-Fabrik</span><a href="#vorlagenhinweis">Vorlagenhinweis</a><p class="note" id="vorlagenhinweis">Fiktive Designvorlage, kein realer Betrieb. Anbieterkennzeichnung, Datenschutzinformationen und echte Kontaktdaten müssen vor einem Kundeneinsatz ergänzt werden.</p><a href="./">Alle Vorlagen</a></footer>`;
}

export function renderSite(id,content=EXAMPLES[id]){
 const t=branch(id);
 if(!content||typeof content!=='object')throw Error('Inhalt fehlt.');
 const desc=`${content.brand}: ${content.lead}`.slice(0,165);
 return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${CSP}"><meta name="description" content="${esc(desc)}"><title>${esc(content.brand)} · ${esc(t.name)}</title><style>${rootCss(t)}${baseCss()}${SERVICE_CSS[id]}${appIntakeCss()}</style></head><body>${body(id,content)}</body></html>`;
}
