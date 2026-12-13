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


# V17: isolated, progressive cinematic layer; no network dependencies.
from html.parser import HTMLParser
from html import escape
class VideoSources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_video = False
        self.videos = []
    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == 'video':
            self.in_video = True
            if d.get('src'): self.videos.append(d['src'])
        elif tag == 'source' and self.in_video and d.get('src'):
            self.videos.append(d['src'])
    def handle_endtag(self, tag):
        if tag == 'video': self.in_video = False
parser = VideoSources()
parser.feed(html)
video_src = next((v for v in parser.videos if v.startswith('./cinematic-assets/') and v.endswith(('.mp4','.webm'))), None)
if not video_src or not (target.parent / video_src).is_file():
    raise RuntimeError('V17: expected existing local portfolio video')
v17 = r"""
<section class="v17" id="experience" aria-labelledby="v17-title">
 <div class="v17-intro"><div class="v17-kicker">MASCHINE OS / EXPERIENCE 01</div><h2 id="v17-title">Komplexität.<br><em>Unter Kontrolle.</em></h2><p>Eine visuelle Reise durch die digitale Prozessorganisation. Von der Information bis zur kontrollierten Aktion.</p></div>
 <div class="v17-camera"><div class="v17-pin"><div class="v17-camera-caption"><span>01 — SYSTEM VIEW</span><span>INTERAKTIVE SCHEMATISCHE DEMO</span></div>
  <div class="v17-world" aria-hidden="true"><div class="v17-grid"></div><div class="v17-ring r1"></div><div class="v17-ring r2"></div><div class="v17-ring r3"></div><div class="v17-cube"><div class="v17-face front">MOS<span>ORCHESTRATION</span></div><div class="v17-face back"></div><div class="v17-face left"></div><div class="v17-face right"></div><div class="v17-face top"></div><div class="v17-face bottom"></div></div><div class="v17-satellite s1">INPUT</div><div class="v17-satellite s2">AGENTS</div><div class="v17-satellite s3">REVIEW</div><div class="v17-satellite s4">OUTPUT</div></div>
  <div class="v17-camera-bottom"><strong>Ein System. Klare Verantwortung.</strong><span>Scrollen, um die Perspektive zu verändern.</span></div></div></div>
 <div class="v17-lab"><div class="v17-kicker">02 — AGENT CONTROL</div><h2>Arbeit sichtbar machen.</h2><p>Wähle einen Prozessschritt. Die Darstellung ist eine interaktive Architektur-Demo, keine Live-Telemetrie.</p><div class="v17-lab-grid"><div class="v17-controls" role="group" aria-label="Prozessschritt auswählen"><button type="button" aria-pressed="true" data-phase="0">01 <span>Information erfassen</span></button><button type="button" aria-pressed="false" data-phase="1">02 <span>Agenten koordinieren</span></button><button type="button" aria-pressed="false" data-phase="2">03 <span>Ergebnis prüfen</span></button><button type="button" aria-pressed="false" data-phase="3">04 <span>Aktion freigeben</span></button></div><div class="v17-console" data-phase="0"><div class="v17-console-head"><span>MASCHINE OS / SIMULATION</span><span>● DEMO</span></div><svg viewBox="0 0 640 260" role="img" aria-label="Schematische Datenströme zwischen vier Prozessphasen"><defs><linearGradient id="v17-flow"><stop stop-color="#bffb99"/><stop offset="1" stop-color="#4ee0bf"/></linearGradient></defs><path class="v17-line" d="M75 130 H565" fill="none" stroke="#356354" stroke-width="2" stroke-dasharray="6 8"/><path class="v17-signal" d="M75 130 H565" fill="none" stroke="url(#v17-flow)" stroke-width="4" stroke-dasharray="40 450"/><g class="v17-dot d0"><circle cx="75" cy="130" r="37"/><text x="75" y="136">01</text></g><g class="v17-dot d1"><circle cx="238" cy="130" r="37"/><text x="238" y="136">02</text></g><g class="v17-dot d2"><circle cx="402" cy="130" r="37"/><text x="402" y="136">03</text></g><g class="v17-dot d3"><circle cx="565" cy="130" r="37"/><text x="565" y="136">04</text></g></svg><div class="v17-console-copy" aria-live="polite"><strong>Information erfassen</strong><p>Anfragen und vorhandene Daten strukturiert übernehmen.</p></div></div></div></div>
 <div class="v17-cases"><div class="v17-case-pin"><div class="v17-kicker">03 — ANWENDUNGEN / BEISPIELSZENARIEN</div><h2>Mehr Zeit für das Wesentliche.</h2><div class="v17-track-clip" tabindex="0" aria-label="Anwendungsbeispiele, horizontal scrollbar"><div class="v17-track">
 <article><span>01 / LOGISTIK</span><h3>Warenfluss im Blick.</h3><div class="v17-case-art"><i></i><i></i><i></i><i></i><i></i></div><p>Lieferdaten strukturieren, Abweichungen sichtbar machen und Bestandsprüfungen vorbereiten.</p></article>
 <article><span>02 / BACKOFFICE</span><h3>Von E-Mail zu Aufgabe.</h3><div class="v17-case-art mail"><i></i><i></i><i></i></div><p>Anfragen sortieren, Entwürfe vorbereiten und Verantwortlichen zur Prüfung vorlegen.</p></article>
 <article><span>03 / E-COMMERCE</span><h3>Ein klarer Produktprozess.</h3><div class="v17-case-art commerce"><i></i><i></i><i></i><i></i></div><p>Produktinformationen, Medien und Veröffentlichungsschritte in einer nachvollziehbaren Kette organisieren.</p></article>
 <article><span>04 / SOFTWARE</span><h3>Von der Idee zur Lösung.</h3><div class="v17-case-art code"><i></i><i></i><i></i><i></i></div><p>Anforderungen strukturieren, Umsetzung planen und Ergebnisse durch Tests absichern.</p></article>
 </div></div><div class="v17-case-meter" aria-hidden="true"><i></i></div></div></div>
 <div class="v17-film"><div class="v17-film-pin"><div class="v17-kicker">04 — MOTION PICTURE</div><h2>Du steuerst den Film.</h2><p>Scrollen oder den Regler bewegen, um die vorhandene Portfolio-Filmsequenz zu erkunden.</p><div class="v17-film-screen"><video id="v17-video" muted playsinline preload="metadata" controls src="__V17_VIDEO__" aria-label="Portfolio-Film, interaktive Vorschau"></video><div class="v17-film-mark" aria-hidden="true">MASCHINE OS / MOTION STUDY</div></div><div class="v17-film-tools"><label><input id="v17-scrub" type="checkbox" checked> Scrollsteuerung</label><label for="v17-range">Filmposition</label><input id="v17-range" type="range" min="0" max="100" value="0" step="1"></div><noscript>Der Film kann mit den normalen Videosteuerungen abgespielt werden.</noscript></div></div>
 <div class="v17-compare"><div class="v17-kicker">05 — BEFORE / AFTER</div><h2>Der Unterschied liegt im Prozess.</h2><p>Beispiel für einen möglichen Sollprozess, keine gemessenen Kundenergebnisse.</p><div class="v17-compare-grid"><article><small>VORHER</small><h3>Verteilt &amp; manuell</h3><div class="v17-process"><span>Posteingang</span><span>Manuelle Suche</span><span>Rückfragen</span><span>Einzelne Listen</span></div></article><article><small>NACHHER / ZIELBILD</small><h3>Strukturiert &amp; kontrolliert</h3><div class="v17-process"><span>Eingang erfassen</span><span>Daten zuordnen</span><span>Entwurf prüfen</span><span>Freigabe dokumentieren</span></div></article></div><label for="v17-compare-range">Prozessvergleich hervorheben</label><input id="v17-compare-range" type="range" min="0" max="100" value="50"><p id="v17-compare-note" aria-live="polite">Beide Abläufe im direkten Vergleich.</p><a class="btn" href="#demo">Konkrete Arbeitsproben ansehen</a></div>
</section>
"""
v17 = v17.replace('__V17_VIDEO__', escape(video_src, quote=True))
v17css = r"""
.v17{--a:#caff9d;--ink:#07130f;--muted:#a8c0b5;background:var(--ink);color:#eff8f2;isolation:isolate;overflow:clip;font-family:inherit}
.v17 *{box-sizing:border-box}.v17 h2{font-size:clamp(2.6rem,6.6vw,7.8rem);line-height:.98;letter-spacing:-.072em;font-weight:650;margin:20px 0 24px;color:#eff8f2}.v17 h2 em{font-style:normal;color:var(--a)}.v17 p{color:var(--muted);max-width:660px;font-size:clamp(1rem,1.35vw,1.2rem);line-height:1.55}.v17-kicker{font-size:.72rem;letter-spacing:.18em;color:var(--a);font-weight:700}.v17-intro,.v17-lab,.v17-compare{width:min(1360px,91%);margin:auto;padding:clamp(70px,10vw,160px) 0}.v17-intro h2{font-size:clamp(3.2rem,10vw,11rem)}.v17-camera{height:190vh}.v17-pin{position:sticky;top:76px;height:calc(100svh - 76px);min-height:450px;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 50% 50%,#2d5a48,#10251e 44%,#07130f 76%);border-block:1px solid #caff9d24;perspective:1050px}.v17-camera-caption,.v17-camera-bottom{position:absolute;left:5%;right:5%;display:flex;justify-content:space-between;z-index:5;gap:12px}.v17-camera-caption{top:5%;font-size:.65rem;letter-spacing:.15em;color:#aac6b9}.v17-camera-bottom{bottom:6%;align-items:end}.v17-camera-bottom strong{font-size:clamp(1.3rem,3vw,3rem);letter-spacing:-.05em}.v17-camera-bottom span{color:var(--muted);font-size:.82rem}.v17-world{position:absolute;inset:10% 12%;display:grid;place-items:center;transform-style:preserve-3d;transform:rotateX(var(--rx,12deg)) rotateY(var(--ry,-16deg)) scale(var(--zoom,.8));will-change:transform}.v17-grid{position:absolute;width:110%;height:100%;background:linear-gradient(#8df6b51e 1px,transparent 1px),linear-gradient(90deg,#8df6b51e 1px,transparent 1px);background-size:45px 45px;transform:rotateX(75deg) translateZ(-170px);mask-image:radial-gradient(black,transparent 70%)}.v17-ring{position:absolute;width:min(55vw,480px);aspect-ratio:1;border:1px solid #adf9af55;border-radius:50%;box-shadow:0 0 40px #92ffc014;transform:rotateX(62deg) rotateZ(var(--orbit,0deg))}.v17-ring.r2{width:min(68vw,620px);border-style:dashed;transform:rotateX(65deg) rotateZ(calc(var(--orbit,0deg) * -1))}.v17-ring.r3{width:min(44vw,370px);transform:rotateY(64deg) rotateZ(var(--orbit,0deg))}.v17-cube{--s:clamp(105px,19vw,220px);--half:calc(var(--s)/2);width:var(--s);height:var(--s);position:relative;transform-style:preserve-3d;transform:rotateX(-14deg) rotateY(25deg)}.v17-face{position:absolute;inset:0;border:1px solid #caff9d88;background:linear-gradient(135deg,#315d46,#11261d);box-shadow:inset 0 0 30px #b5ffae15;backface-visibility:hidden}.v17-face.front{transform:translateZ(var(--half));display:grid;place-content:center;text-align:center;font-size:clamp(1.7rem,5vw,4.4rem);font-weight:800;letter-spacing:-.08em;color:var(--a)}.v17-face.front span{font-size:.52rem;letter-spacing:.12em}.v17-face.back{transform:rotateY(180deg) translateZ(var(--half))}.v17-face.left{transform:rotateY(-90deg) translateZ(var(--half))}.v17-face.right{transform:rotateY(90deg) translateZ(var(--half))}.v17-face.top{transform:rotateX(90deg) translateZ(var(--half));background:#528566}.v17-face.bottom{transform:rotateX(-90deg) translateZ(var(--half))}.v17-satellite{position:absolute;border:1px solid #a6f5ad55;padding:12px 17px;border-radius:8px;background:#10291feb;font-size:.7rem;letter-spacing:.12em;box-shadow:0 12px 25px #0005}.v17-satellite.s1{top:20%;left:10%;transform:translateZ(70px)}.v17-satellite.s2{top:20%;right:10%;transform:translateZ(110px)}.v17-satellite.s3{bottom:20%;left:10%;transform:translateZ(100px)}.v17-satellite.s4{bottom:20%;right:10%;transform:translateZ(70px)}
.v17-lab-grid{display:grid;grid-template-columns:1fr 1.65fr;gap:24px;margin-top:45px}.v17-controls{display:grid;gap:8px}.v17-controls button{display:flex;align-items:center;text-align:left;gap:20px;padding:22px;border:1px solid #a6f5ad30;border-radius:10px;background:#11251e;color:var(--muted);font:inherit;cursor:pointer}.v17-controls button span{font-weight:650;color:#eff8f2}.v17-controls button[aria-pressed=true]{border-color:var(--a);background:#264936;color:var(--a)}.v17-controls button:focus-visible,.v17 input:focus-visible,.v17 a:focus-visible{outline:2px solid var(--a);outline-offset:4px}.v17-console{border:1px solid #a6f5ad38;border-radius:16px;background:radial-gradient(ellipse at 50% 0%,#224535,#0c1e17);padding:clamp(16px,3vw,40px);min-width:0}.v17-console-head{display:flex;justify-content:space-between;gap:8px;color:var(--a);font-size:.65rem;letter-spacing:.1em}.v17-console svg{display:block;width:100%;height:auto}.v17-dot circle{fill:#16372a;stroke:#719b80;stroke-width:2}.v17-dot text{text-anchor:middle;fill:#d7eadd;font-size:18px;font-weight:700}.v17-console[data-phase="0"] .d0 circle,.v17-console[data-phase="1"] .d1 circle,.v17-console[data-phase="2"] .d2 circle,.v17-console[data-phase="3"] .d3 circle{fill:#57834c;stroke:var(--a);stroke-width:4}.v17-signal{animation:v17-signal 3s linear infinite}@keyframes v17-signal{to{stroke-dashoffset:-490}}.v17-console-copy strong{font-size:1.5rem;color:#eff8f2}.v17-console-copy p{margin:8px 0 0}
.v17-cases{padding:80px 0}.v17-case-pin{width:min(1500px,91%);margin:auto}.v17-track-clip{overflow-x:auto;scroll-snap-type:x proximity}.v17-track{display:flex;gap:18px;width:max-content;padding:20px 0}.v17-track article{scroll-snap-align:start;width:min(79vw,520px);border:1px solid #a6f5ad35;border-radius:15px;background:#11251d;padding:clamp(20px,3vw,36px)}.v17-track article span,.v17-compare small{color:var(--a);font-size:.7rem;letter-spacing:.13em}.v17-track h3,.v17-compare h3{font-size:clamp(1.7rem,3vw,3rem);line-height:1.06;letter-spacing:-.05em;margin:20px 0;color:#eff8f2}.v17-case-art{height:150px;display:flex;gap:12px;align-items:flex-end;justify-content:center;padding:18px;background:repeating-linear-gradient(0deg,#163d3020 0 1px,transparent 1px 18px);border-block:1px solid #a6f5ad28}.v17-case-art i{display:block;width:16%;height:50%;background:linear-gradient(0deg,#285140,#a4e8a5);border:1px solid #caff9d65;border-radius:4px;box-shadow:0 0 18px #98f2a31c}.v17-case-art i:nth-child(2n){height:85%}.v17-case-art i:nth-child(3n){height:65%}.v17-case-art.mail,.v17-case-art.code{flex-direction:column;align-items:start;gap:10px}.v17-case-art.mail i,.v17-case-art.code i{height:18%;width:90%}.v17-case-art.mail i:nth-child(2n),.v17-case-art.code i:nth-child(2n){width:65%}.v17-case-meter{height:2px;background:#ffffff20;margin-top:18px}.v17-case-meter i{display:block;width:100%;height:100%;background:var(--a);transform:scaleX(var(--case-progress,0));transform-origin:left}
.v17-film{padding:90px 0}.v17-film-pin{width:min(1200px,91%);margin:auto}.v17-film-screen{position:relative;background:#000;border:1px solid #a6f5ad35;border-radius:14px;overflow:hidden;box-shadow:0 25px 100px #0006}.v17-film-screen video{display:block;width:100%;max-height:55vh;aspect-ratio:16/9;object-fit:contain;background:#000}.v17-film-mark{position:absolute;left:3%;top:5%;font-size:.62rem;letter-spacing:.15em;color:#fff;pointer-events:none;background:#07130faa;padding:6px 8px}.v17-film-tools{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:16px;color:var(--muted)}.v17 input[type=range]{accent-color:var(--a);min-width:130px;flex:1}.v17 input[type=checkbox]{accent-color:var(--a)}.v17-compare-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:36px 0 20px}.v17-compare-grid article{border:1px solid #a6f5ad38;border-radius:15px;padding:clamp(18px,3vw,40px);background:#11251d}.v17-compare-grid article:first-child{border-color:rgba(255,255,255,var(--before,.5))}.v17-compare-grid article:last-child{border-color:rgba(202,255,157,var(--after,.5));background:linear-gradient(135deg,#1d3d2c,#11251d)}.v17-process{display:grid;gap:10px}.v17-process span{border:1px solid #ffffff20;border-radius:6px;padding:12px;color:#d9e8dd;font-size:.9rem}.v17-compare label{display:block;color:var(--muted)}.v17-compare input{display:block;width:100%;max-width:500px;margin:14px 0 30px}.v17-compare .btn{display:inline-flex}
@media(min-width:1000px) and (min-height:690px) and (prefers-reduced-motion:no-preference){.v17.enhanced .v17-cases{height:210vh;padding:0}.v17.enhanced .v17-case-pin{position:sticky;top:90px;padding:25px 0}.v17.enhanced .v17-track-clip{overflow:hidden}.v17.enhanced .v17-track{transform:translateX(var(--track-x,0px));will-change:transform}.v17.enhanced .v17-film{height:220vh;padding:0}.v17.enhanced .v17-film-pin{position:sticky;top:85px}.v17.enhanced .v17-film h2{font-size:clamp(2.5rem,5vw,5rem);margin:10px 0}.v17.enhanced .v17-film p{margin:8px 0 14px}.v17.enhanced .v17-film-screen video{max-height:48vh}}
@media(max-width:999px),(max-height:689px){.v17-camera{height:auto}.v17-pin{position:relative;top:auto;height:clamp(420px,65vh,700px)}.v17-camera-bottom{flex-direction:column;align-items:start}.v17-lab-grid{grid-template-columns:1fr}.v17-track-clip{overflow-x:auto}.v17-world{inset:12% 4%}.v17-film-screen video{max-height:none}}
@media(max-width:600px){.v17-compare-grid{grid-template-columns:1fr}.v17-camera-caption{font-size:.5rem}.v17-satellite{padding:7px;font-size:.55rem}.v17-controls button{padding:14px}.v17-console-head{font-size:.53rem}}
@media(prefers-reduced-motion:reduce){.v17-camera{height:auto}.v17-pin{position:relative;top:auto;height:520px}.v17-world{transform:rotateX(12deg) rotateY(-16deg) scale(.8)!important;will-change:auto}.v17-signal{animation:none}.v17-track{transform:none!important}.v17-case-meter{display:none}}
@media print{.v17{color:#111;background:#fff}.v17-camera,.v17-film,.v17-case-meter,.v17-controls,.v17-compare input,.v17-compare label{display:none}.v17 h2,.v17 h3,.v17 p{color:#222}.v17-cases{height:auto!important}.v17-track{display:grid;width:auto;transform:none!important}.v17-track article{width:auto}.v17-console,.v17-track article,.v17-compare-grid article{background:#fff;color:#111}}
"""
v17js = r"""
(() => {
 'use strict';
 const root=document.querySelector('.v17');if(!root)return;
 const q=s=>root.querySelector(s), qa=s=>Array.from(root.querySelectorAll(s));
 const motion=matchMedia('(prefers-reduced-motion: reduce)'), desktop=matchMedia('(min-width:1000px) and (min-height:690px)');
 const camera=q('.v17-camera'),world=q('.v17-world'),cases=q('.v17-cases'),track=q('.v17-track'),clip=q('.v17-track-clip'),film=q('.v17-film'),video=q('#v17-video'),scrub=q('#v17-scrub'),range=q('#v17-range');
 const clamp=x=>Math.max(0,Math.min(1,x)); const progress=el=>clamp((85-el.getBoundingClientRect().top)/Math.max(1,el.offsetHeight-innerHeight+85));
 let queued=false, pending=null;
 function seek(p){if(!Number.isFinite(video.duration)||video.duration<=0)return;const t=clamp(p)*Math.max(0,video.duration-.05);if(Math.abs(video.currentTime-t)<.12)return;if(video.seeking){pending=t;return;}try{video.currentTime=t;}catch(e){pending=null;}}
 video.addEventListener('seeked',()=>{if(pending!==null){const t=pending;pending=null;if(video.paused)seek(t/Math.max(.01,video.duration-.05));}});
 function paint(){queued=false;const active=!motion.matches&&desktop.matches;root.classList.toggle('enhanced',active);
  if(!active)return;
  const p=progress(camera);world.style.setProperty('--rx',(20-p*30)+'deg');world.style.setProperty('--ry',(-28+p*56)+'deg');world.style.setProperty('--zoom',(.78+p*.38).toFixed(3));world.style.setProperty('--orbit',(p*110)+'deg');
  const c=progress(cases);track.style.setProperty('--track-x',(-Math.max(0,track.scrollWidth-clip.clientWidth)*c)+'px');cases.style.setProperty('--case-progress',c);
  if(scrub.checked&&video.paused){const f=progress(film),r=film.getBoundingClientRect();if(r.top<innerHeight&&r.bottom>0){range.value=Math.round(f*100);seek(f);}}
 }
 function queue(){if(!queued){queued=true;requestAnimationFrame(paint);}}
 function mode(){const active=!motion.matches&&desktop.matches;scrub.checked=active;scrub.disabled=!active;pending=null;queue();}
 addEventListener('scroll',queue,{passive:true});addEventListener('resize',queue,{passive:true});motion.addEventListener?.('change',mode);desktop.addEventListener?.('change',mode);
 video.addEventListener('loadedmetadata',queue);video.addEventListener('play',()=>{scrub.checked=false;pending=null;});video.addEventListener('timeupdate',()=>{if(!scrub.checked&&video.duration>0)range.value=Math.round(video.currentTime/video.duration*100);});
 range.addEventListener('input',()=>{scrub.checked=false;pending=null;video.pause();seek(Number(range.value)/100);});scrub.addEventListener('change',()=>{pending=null;if(scrub.checked)video.pause();queue();});
 const descriptions=[['Information erfassen','Anfragen und vorhandene Daten strukturiert übernehmen.'],['Agenten koordinieren','Aufgaben mit definiertem Kontext und klaren Zuständigkeiten vorbereiten.'],['Ergebnis prüfen','Vorschläge anhand von Regeln und menschlicher Kontrolle bewerten.'],['Aktion freigeben','Den nächsten Schritt nach einer nachvollziehbaren Entscheidung auslösen.']];
 qa('[data-phase]').filter(el=>el.tagName==='BUTTON').forEach(button=>button.addEventListener('click',()=>{const i=Number(button.dataset.phase);qa('.v17-controls button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));q('.v17-console').dataset.phase=String(i);q('.v17-console-copy strong').textContent=descriptions[i][0];q('.v17-console-copy p').textContent=descriptions[i][1];}));
 q('#v17-compare-range').addEventListener('input',e=>{const p=Number(e.target.value)/100;q('.v17-compare-grid').style.setProperty('--before',.15+.85*(1-p));q('.v17-compare-grid').style.setProperty('--after',.15+.85*p);q('#v17-compare-note').textContent=p<.34?'Vorher: Informationen werden manuell gesucht und zusammengeführt.':p>.66?'Zielbild: Ein definierter Ablauf bereitet die Entscheidung vor und dokumentiert die Freigabe.':'Beide Abläufe im direkten Vergleich.';});
 mode();
})();
"""
anchor = '<section class="sec audience-section"'
if html.count(anchor) != 1 or html.count('</head>') != 1:
    raise RuntimeError('V17 insertion anchors changed')
html = html.replace(anchor, v17 + anchor, 1)
html = html.replace('</head>', '<link rel="stylesheet" href="./cinematic-assets/v17.css"><script defer src="./cinematic-assets/v17.js"></script></head>', 1)
(assets / 'v17.css').write_text(v17css, encoding='utf-8')
(assets / 'v17.js').write_text(v17js, encoding='utf-8')
target.write_text(html, encoding='utf-8')
assert html.count('id="experience"') == 1
assert '__V17_VIDEO__' not in html
print('V17 immersive experience: 3D CSS, process controls, horizontal scroll, video scrub, comparison; existing content retained')
