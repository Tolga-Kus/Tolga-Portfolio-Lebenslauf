// "App-Einzug" hero: generic app tiles fly into one core, then a dashboard unfolds from it.
// CSS only (no script, no library): transform/opacity animations, reduced motion = static dashboard.
// Icons are generic line glyphs (no third-party brand logos).
const ICONS=Object.freeze({
 mail:'<path d="M3 6h18v12H3z"/><path d="m3 7 9 7 9-7"/>',
 calendar:'<path d="M4 6h16v14H4z"/><path d="M4 10h16M8 3v5M16 3v5"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/>',
 shop:'<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
 social:'<path d="M4 7h16v12H4z"/><circle cx="12" cy="13" r="3.5"/><path d="M9 7l1.5-3h3L15 7"/>',
 numbers:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
});
// Start positions around the core (percent of the stage) and stagger order.
const TILES=Object.freeze([
 ['mail','E-Mail',-150,-110],['calendar','Kalender',150,-120],['chat','Chat',-190,30],
 ['shop','Shop',190,40],['social','Social',-110,140],['numbers','Zahlen',120,150],
]);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=id=>`<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" focusable="false">${ICONS[id]}</svg>`;

export function appIntakeCss(){
 return `.intake{position:relative;height:min(78vw,460px);display:grid;place-items:center;isolation:isolate}
.intake-core{width:84px;height:84px;border-radius:50%;display:grid;place-items:center;background:var(--accent);color:var(--accent-text);font:700 1.6rem/1 var(--display);box-shadow:0 0 0 12px rgba(0,0,0,.06);animation:core-pulse var(--dur) var(--ease) 1.9s both;z-index:2}
.intake-tile{position:absolute;left:50%;top:50%;width:76px;margin:-38px 0 0 -38px;display:grid;justify-items:center;gap:6px;padding:10px 6px;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:var(--radius);font:600 .72rem/1 var(--body);transform:translate(var(--x),var(--y));animation:tile-in 1.1s var(--ease) var(--d) both}
.intake-tile svg{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;color:var(--accent)}
.intake-board{position:absolute;inset:6% 4%;display:grid;grid-template-columns:repeat(2,1fr);align-content:center;gap:10px;padding:14px;background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);box-shadow:0 24px 60px rgba(0,0,0,.18);transform-origin:50% 50%;animation:board-open var(--dur) var(--ease) 2.3s both;z-index:3}
.intake-board h3{grid-column:1/-1;margin:0;font:600 .8rem/1 var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.intake-widget{padding:12px;border:1px solid var(--line);border-radius:var(--radius);background:var(--bg);color:var(--text);font:500 .9rem/1.35 var(--body)}
.intake-widget b{display:block;font:700 1.25rem/1.1 var(--display);color:var(--accent)}
@keyframes tile-in{0%{opacity:0;transform:translate(var(--x),var(--y)) scale(.8)}18%{opacity:1;transform:translate(var(--x),var(--y)) scale(1)}100%{opacity:0;transform:translate(0,0) scale(.15)}}
@keyframes core-pulse{0%{transform:scale(1)}40%{transform:scale(1.25)}100%{transform:scale(0);opacity:0}}
@keyframes board-open{0%{opacity:0;transform:scale(.08)}100%{opacity:1;transform:scale(1)}}
@media (prefers-reduced-motion:reduce){.intake-tile,.intake-core{display:none}.intake-board{animation:none}}`;
}

export function appIntakeHtml({initial,widgets}){
 if(typeof initial!=='string'||!/^\S{1,2}$/u.test(initial))throw Error('Initiale prüfen.');
 if(!Array.isArray(widgets)||widgets.length!==4)throw Error('Genau 4 Widgets.');
 const tiles=TILES.map(([id,label,x,y],i)=>`<li class="intake-tile" style="--x:${x}px;--y:${y}px;--d:${(.15*i).toFixed(2)}s">${icon(id)}<span>${esc(label)}</span></li>`).join('');
 const board=widgets.map(([value,label])=>`<div class="intake-widget"><b>${esc(value)}</b>${esc(label)}</div>`).join('');
 return `<div class="intake" role="img" aria-label="Apps wie E-Mail, Kalender, Chat, Shop, Social und Zahlen fließen in ein gemeinsames Dashboard"><ul class="intake-apps" aria-hidden="true" style="list-style:none;margin:0;padding:0">${tiles}</ul><div class="intake-core" aria-hidden="true">${esc(initial)}</div><div class="intake-board" aria-hidden="true"><h3>Beispielansicht · ein Dashboard</h3>${board}</div></div>`;
}
