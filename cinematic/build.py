"""Cinematic V16 enhancement; retains the source portfolio and its disclosures."""
import base64
import hashlib
import pathlib
import re
import sys

target = pathlib.Path(sys.argv[1])
html = target.read_text(encoding="utf-8")
assets = target.parent / "cinematic-assets"
assets.mkdir(exist_ok=True)
types = {"image/webp":"webp", "image/jpeg":"jpg", "image/png":"png", "video/mp4":"mp4", "video/webm":"webm"}
pattern = re.compile(r'(?P<attr>\b(?:src|poster)=")data:(?P<mime>image/(?:webp|jpeg|png)|video/(?:mp4|webm));base64,(?P<data>[A-Za-z0-9+/=\r\n]+)"')
count = 0
def externalize(match):
    global count
    raw = base64.b64decode(match["data"], validate=True)
    name = hashlib.sha256(raw).hexdigest()[:24] + "." + types[match["mime"]]
    (assets / name).write_bytes(raw)
    count += 1
    return match["attr"] + "./cinematic-assets/" + name + '"'
html = pattern.sub(externalize, html)
if count < 3:
    raise RuntimeError("Expected existing portfolio media")

css = r"""
/* MASCHINE OS / V16 cinematic motion layer */
:root{--cin-bg:#0a1413;--cin-accent:#d5fa93;--cin-rule:#ffffff24}
body{overflow-x:clip}
.nav{background:#0b1715e8;backdrop-filter:blur(20px);border-bottom-color:#b0d2b720}
.navin{max-width:1480px}
.navlinks{gap:clamp(8px,1.15vw,20px)}
.btn{border-radius:999px;transition:background .22s,color .22s,box-shadow .22s,transform .22s}
@media(hover:hover){.btn:hover{transform:translateY(-2px);box-shadow:0 12px 30px #23392b20}}
.hero.dark{isolation:isolate;position:relative;min-height: min(840px,calc(100svh - 74px));display:flex;align-items:center;padding:clamp(64px,9vw,140px) 0;background:radial-gradient(ellipse at 86% 30%,#2b5144,transparent 58%),#0a1413}
.hero .wrap{width:min(1480px,calc(100% - 9vw));max-width:none;z-index:2}
.hero .herogrid{grid-template-columns:1.04fr .96fr;gap:clamp(24px,4vw,70px)}
.hero h1{font-size:clamp(3.2rem,6.6vw,7.8rem);line-height:.96;letter-spacing:-.075em;font-weight:650;max-width:900px}
.hero h1 span{color:var(--cin-accent)}
.hero .lead{max-width:560px;font-size:clamp(1rem,1.25vw,1.25rem);color:#c6d6cc}
.hero .hero-photo{position:relative;overflow:hidden;border:1px solid #d5fa9340;border-radius:20px;box-shadow:0 45px 110px #0008;margin:0;background:#142b25;isolation:isolate}
.hero .hero-photo img{width:100%;height:clamp(330px,42vw,650px);object-fit:cover;display:block;transform:scale(calc(1.035 + var(--hero-progress,0)*.10));transform-origin:50% 40%}
.hero .hero-photo:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(180deg,transparent 38%,#07120e99 84%,#07120ec9);z-index:0}
.hero .hero-photo-label,.hero .hero-photo figcaption{z-index:1}
.hero .hero-photo-label{position:absolute;left:7%;right:7%;bottom:16%;color:#fff}
.hero .hero-photo-label strong{display:block;font-size:clamp(1.2rem,2.4vw,2.9rem);line-height:1.05;letter-spacing:-.04em}
.hero .hero-photo figcaption{position:absolute;bottom:0;left:0;right:0;padding:12px 7%;font-size:.67rem;color:#c5d6cd;background:#0a1413a6}
.hero .subnote{max-width:560px}
.sec{padding-block:clamp(65px,8vw,138px)}
.sec .intro h2{font-size:clamp(2.4rem,4.7vw,5.3rem);letter-spacing:-.063em;line-height:1.02}
.sec .intro{margin-bottom:clamp(28px,4vw,65px)}
.service,.case,.visual-card,.evidencepanel{transition:box-shadow .3s ease,border-color .3s ease}
@media(hover:hover){.service:hover,.case:hover,.visual-card:hover{box-shadow:0 20px 60px #10231e15;border-color:#80aa8a}}
.film-section,.workflow,.contact{background:#0b1715}
.film-section video{border-radius:14px;box-shadow:0 30px 90px #0006}
.cin-progress{position:fixed;top:0;left:0;width:100%;height:3px;z-index:100;pointer-events:none;background:#d5fa93;transform:scaleX(0);transform-origin:left center}
.cin-story{position:relative;isolation:isolate;background:#0a1413;color:#f2f7f0;padding:clamp(70px,9vw,140px) 0;overflow:clip}
.cin-story .cin-wrap{width:min(1400px,calc(100% - 9vw));margin:auto}
.cin-story p{color:#b5c8bf}
.cin-kicker{display:flex;align-items:center;gap:12px;text-transform:uppercase;letter-spacing:.18em;font-size:.72rem;color:var(--cin-accent);font-weight:700}
.cin-kicker:before{content:"";display:inline-block;width:28px;height:1px;background:currentColor}
.cin-story h2{max-width:1020px;font-size:clamp(2.7rem,6vw,6.8rem);line-height:.98;letter-spacing:-.065em;font-weight:600;margin:22px 0 34px}
.cin-story-grid{display:grid;grid-template-columns:1.12fr .88fr;gap:clamp(35px,8vw,120px);align-items:start}
.cin-stage{position:sticky;top:110px;aspect-ratio:1.05;display:grid;place-items:center;isolation:isolate;border:1px solid var(--cin-rule);border-radius:24px;overflow:hidden;background:radial-gradient(ellipse,#244a39 0%,#10221d 42%,#0b1715 75%)}
.cin-stage:before{content:"";position:absolute;inset:0;background:linear-gradient(#c0f6ad0c 1px,transparent 1px),linear-gradient(90deg,#c0f6ad0c 1px,transparent 1px);background-size:35px 35px;mask-image:radial-gradient(black,transparent 80%)}
.cin-stage-label{position:absolute;top:6%;left:6%;right:6%;display:flex;justify-content:space-between;font-size:.63rem;letter-spacing:.15em;color:#a6c4b4}
.cin-orbit{position:absolute;width:72%;aspect-ratio:1;border:1px solid #bde8a33d;border-radius:50%;transform:rotate(calc(var(--story-progress,0)*75deg));box-shadow:0 0 55px #bde8a310}
.cin-orbit:before,.cin-orbit:after{content:"";position:absolute;inset:13%;border:1px dashed #d5fa9340;border-radius:50%}
.cin-orbit:after{inset:-10%;border-style:solid;border-color:#c3e8b01a}
.cin-core{position:relative;z-index:2;width:41%;aspect-ratio:1;display:grid;place-content:center;text-align:center;border-radius:50%;border:1px solid #d5fa9360;background:radial-gradient(circle at 30% 20%,#3b5f46,#0e201a 72%);box-shadow:0 0 80px #b7fa7e25;color:var(--cin-accent);font-size:clamp(1rem,2vw,2rem);font-weight:650;letter-spacing:-.04em;line-height:1.1;transition:transform .65s cubic-bezier(.2,.8,.2,1)}
.cin-core small{display:block;color:#a6c4b4;font-size:.58rem;letter-spacing:.12em;margin-top:8px;font-weight:500}
.cin-node{position:absolute;z-index:3;max-width:43%;padding:10px 13px;border:1px solid #bde8a33f;border-radius:9px;background:#10251eea;color:#c8dfd1;font-size:clamp(.65rem,1vw,.85rem);letter-spacing:.03em;transition:background .45s,border .45s,color .45s,transform .45s}
.cin-node[data-node="0"]{top:23%;left:7%}.cin-node[data-node="1"]{top:23%;right:7%}.cin-node[data-node="2"]{bottom:23%;right:7%}
.cin-stage[data-active="0"] [data-node="0"],.cin-stage[data-active="1"] [data-node="1"],.cin-stage[data-active="2"] [data-node="2"]{border-color:var(--cin-accent);color:#102015;background:var(--cin-accent);transform:translateY(-4px)}
.cin-stage[data-active="1"] .cin-core{transform:scale(1.13)}
.cin-stage[data-active="2"] .cin-core{transform:scale(.91)}
.cin-stage-meter{position:absolute;bottom:7%;left:7%;right:7%;height:2px;background:#ffffff20}
.cin-stage-meter:after{content:"";position:absolute;inset:0;background:var(--cin-accent);transform:scaleX(var(--story-progress,0));transform-origin:left}
.cin-chapter{min-height:42vh;display:flex;flex-direction:column;justify-content:center;border-top:1px solid var(--cin-rule);padding:30px 0}
.cin-chapter:last-child{border-bottom:1px solid var(--cin-rule)}
.cin-chapter small{font-size:.76rem;letter-spacing:.15em;color:var(--cin-accent)}
.cin-chapter h3{font-size:clamp(1.9rem,3.8vw,4rem);line-height:1.04;letter-spacing:-.05em;margin:15px 0}
.cin-chapter p{font-size:clamp(1rem,1.25vw,1.18rem);max-width:470px}
.cin-story-cta{margin-top:30px}
@media(max-width:900px){.hero .herogrid{grid-template-columns:1fr}.hero.dark{min-height:unset}.hero .hero-photo img{height:clamp(240px,58vw,520px)}.cin-story-grid{grid-template-columns:1fr;gap:25px}.cin-stage{position:relative;top:auto;max-height:510px;aspect-ratio:1.35}.cin-chapter{min-height:unset;padding:36px 0}.cin-stage-label{font-size:.55rem}}
@media(max-width:620px){.hero .wrap,.cin-story .cin-wrap{width:calc(100% - 34px)}.hero h1{font-size:clamp(2.7rem,11vw,4.5rem);overflow-wrap:normal;hyphens:none}.hero .actions{gap:8px}.hero .btn{font-size:.8rem;padding:13px 15px}.hero .hero-photo-label{bottom:19%}.cin-stage{aspect-ratio:1.05;border-radius:16px}.cin-node{padding:7px 8px}.cin-core small{font-size:.5rem}.sec .intro h2{font-size:clamp(2rem,9vw,3.3rem)}}
@media(prefers-reduced-motion:reduce){.cin-progress{display:none}.cin-stage{position:relative;top:auto}.cin-chapter{min-height:unset}.cin-orbit,.cin-core,.cin-node,.hero .hero-photo img{transform:none!important;transition:none!important}}
@media print{.cin-story{color:#111;background:#fff}.cin-story p{color:#444}.cin-kicker,.cin-chapter small{color:#356847}.cin-stage,.cin-progress{display:none}.cin-story-grid{display:block}.cin-chapter{min-height:0}}
"""
js = r"""
(() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const stage = document.querySelector('.cin-stage');
  const chapters = [...document.querySelectorAll('.cin-chapter')];
  if (!hero || !stage || !chapters.length) return;
  const progress = document.createElement('div');
  progress.className = 'cin-progress';
  progress.setAttribute('aria-hidden', 'true');
  document.body.append(progress);
  const clamp = n => Math.min(1, Math.max(0, n));
  let queued = false;
  function paint() {
    queued = false;
    if (reduce.matches) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = 'scaleX(' + clamp(scrollY / Math.max(1, max)) + ')';
    const hr = hero.getBoundingClientRect();
    if (hr.bottom > 0) hero.style.setProperty('--hero-progress', clamp(-hr.top / Math.max(1, hr.height)).toFixed(3));
    const first = chapters[0].getBoundingClientRect(), last = chapters.at(-1).getBoundingClientRect();
    const center = innerHeight * .52;
    const p = clamp((center - first.top) / Math.max(1, last.bottom - first.top));
    stage.style.setProperty('--story-progress', p.toFixed(3));
    const active = chapters.reduce((best, el, i) => {
      const r = el.getBoundingClientRect(), b = chapters[best].getBoundingClientRect();
      return Math.abs((r.top+r.bottom)/2-center) < Math.abs((b.top+b.bottom)/2-center) ? i : best;
    }, 0);
    stage.dataset.active = String(active);
  }
  function queue() { if (!queued && !reduce.matches) { queued = true; requestAnimationFrame(paint); } }
  addEventListener('scroll', queue, {passive:true});
  addEventListener('resize', queue, {passive:true});
  reduce.addEventListener?.('change', queue);
  queue();
  if (!reduce.matches && 'IntersectionObserver' in window && Element.prototype.animate) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({target, isIntersecting}) => {
        if (!isIntersecting) return;
        observer.unobserve(target);
        if (!reduce.matches && !target.matches(':focus-within')) {
          target.animate([{opacity:.55,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}], {duration:700,easing:'cubic-bezier(.18,.75,.22,1)'});
        }
      });
    }, {threshold:.12});
    document.querySelectorAll('.sec .intro h2,.service,.visual-card,.case,.cin-chapter h3').forEach(el => observer.observe(el));
    const animations = [];
    hero.querySelectorAll('.eyebrow,h1,.lead,.hero-photo').forEach((el,i) => {
      animations.push(el.animate([{opacity:.45,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:900,delay:i*90,easing:'cubic-bezier(.18,.75,.22,1)'}));
    });
    reduce.addEventListener?.('change', () => {if(reduce.matches){observer.disconnect();animations.forEach(a=>a.cancel());}});
  }
})();
"""
story = """
<section class="cin-story" id="system-erlebnis" aria-labelledby="cin-title">
  <div class="cin-wrap">
    <div class="cin-kicker">MASCHINE OS / System in Bewegung</div>
    <h2 id="cin-title">Aus einzelnen Aufgaben wird ein klarer Prozess.</h2>
    <div class="cin-story-grid">
      <div class="cin-stage" aria-hidden="true" data-active="0">
        <div class="cin-stage-label"><span>PROCESS ARCHITECTURE</span><span>SCHEMATISCHE DEMO</span></div>
        <div class="cin-orbit"></div><div class="cin-core">MASCHINE<br>OS<small>ORCHESTRATION</small></div>
        <span class="cin-node" data-node="0">01 · Eingaben</span><span class="cin-node" data-node="1">02 · Analyse</span><span class="cin-node" data-node="2">03 · Freigabe</span><div class="cin-stage-meter"></div>
      </div>
      <div class="cin-chapters">
        <article class="cin-chapter"><small>01 / INPUT</small><h3>Informationen zusammenführen.</h3><p>Anfragen, Lieferdaten und Dokumente in einem definierten Ablauf erfassen. Vorhandene Systeme bleiben die Grundlage.</p></article>
        <article class="cin-chapter"><small>02 / INTELLIGENCE</small><h3>Arbeit vorbereiten.</h3><p>Informationen strukturieren, Prüfregeln anwenden und Entwürfe mit nachvollziehbarem Kontext erstellen.</p></article>
        <article class="cin-chapter"><small>03 / CONTROL</small><h3>Ergebnisse kontrollieren.</h3><p>Verantwortliche prüfen Ergebnisse und geben die nächsten Schritte frei. Ziele und Messgrößen werden im Projekt vereinbart.</p></article>
        <a class="btn cin-story-cta" href="#demo">Interaktive Arbeitsproben ansehen ↗</a>
      </div>
    </div>
  </div>
</section>
"""
marker = '</section><section class="sec audience-section"'
if html.count(marker) != 1 or html.count("</head>") != 1:
    raise RuntimeError("Portfolio insertion anchors changed")
html = html.replace(marker, '</section>' + story + '<section class="sec audience-section"', 1)
html = html.replace("</head>", '<link rel="stylesheet" href="./cinematic-assets/motion.css"><script defer src="./cinematic-assets/motion.js"></script></head>', 1)
(assets / "motion.css").write_text(css, encoding="utf-8")
(assets / "motion.js").write_text(js, encoding="utf-8")
target.write_text(html, encoding="utf-8")
print("Cinematic V16: externalized", count, "media attributes; preserved original sections and scripts")
