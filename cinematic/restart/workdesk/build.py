from pathlib import Path
import shutil,re
root=Path('public');src=Path('cinematic/restart/workdesk');out=root/'workspace'
p=out/'desktop.html';s=p.read_text()
# Keyboard input belongs to the actual desktop, not the camera controls.
s=s.replace("document.addEventListener(type,e=>parent.postMessage({type,clientX:e.clientX||0,clientY:e.clientY||0,key:e.key||''},location.origin),{passive:true})","document.addEventListener(type,e=>{if((type==='keydown'||type==='keyup')&&(e.target instanceof Element)&&e.target.closest('input,textarea,select,button,[contenteditable]'))return;parent.postMessage({type,clientX:e.clientX||0,clientY:e.clientY||0,key:e.key||''},location.origin)},{passive:true})")
s=s.replace('</head>','<link rel="stylesheet" href="./workdesk.css"></head>',1).replace('</body>','<script type="module" src="./workdesk.mjs"></script></body>',1)
p.write_text(s)
for n in ['workdesk.css','workdesk.mjs']:shutil.copyfile(src/n,out/n)
# Visible entry points are a concise secondary strip after the main services, not another home dashboard.
p=root/'index.html';s=p.read_text()
block='<section class="solid mos-practice" id="arbeitswelt"><div class="wrap"><div class="sec-head"><span class="eyebrow">Mehr erfahren / interaktive Projekte</span><h2 class="h2">Eine Software. <em>Ein Arbeitsplatz.</em></h2><p class="lead">Entdecken Sie den virtuellen Computer mit persönlichen Ordnern, Aufgaben, Projektanfragen und Lernanwendungen.</p></div><div class="mos-section-actions"><a class="btn btn-primary" href="./workspace/">3D-Arbeitsplatz betreten ↗</a><a class="btn btn-ghost" href="./workspace/desktop.html">Computer direkt öffnen ↗</a><a class="btn btn-ghost" href="./lab/studium.html">Studium &amp; Lernwebseiten ↗</a></div></div></section>'
assert '<section class="cta" id="kontakt"' in s
s=s.replace('<section class="cta" id="kontakt"',block+'<section class="cta" id="kontakt"',1);p.write_text(s)
p=out/'index.html';s=p.read_text().replace('>PROJEKTE</a>','>COMPUTER ÖFFNEN</a>').replace('<a href="../frozen.html">3D-WELT</a>','');p.write_text(s)
print('V55: local desktop folders, text files, email/request drafts, tasks, playable arcade, app launcher; visible workspace and study entry points')

# V56: keep the funnel, but make personal software projects immediately discoverable.
p=root/'index.html';s=p.read_text()
a='<div class="nav-cta">'
assert a in s
s=s.replace(a,'<div class="mos-nav-workspace"><a href="./workspace/">3D-Arbeitsplatz</a><a href="./lab/studium.html">Studium</a></div>'+a,1)
a='<div class="mos-value-line"'
assert a in s
s=s.replace(a,'<div class="mos-hero-projects"><a href="#arbeitswelt">▣ Virtuelle Arbeitswelt entdecken <span>↘</span></a><a href="./lab/studium.html">▤ Studium &amp; Lernplattformen <span>↗</span></a></div>'+a,1)
start=s.index('<section class="solid mos-practice" id="arbeitswelt">')
end=s.index('</section>',start)+len('</section>')
s=s[:start]+s[end:]
# Real native links, not a second dashboard. Self-contained vector illustrations label the actual project entry.
cards=[
('workspace/','3D-Arbeitsplatz','Erkunden Sie das virtuelle Büro und öffnen Sie den interaktiven Computer.','workspace-art','3D-Welt betreten'),
('workspace/desktop.html','Virtueller Computer','Eigene Ordner, Textdateien, Aufgaben, E-Mail-Entwürfe, Projektanfragen und Spiele.','computer-art','Computer öffnen'),
('lab/studium.html','Engineering Learning Campus','Vier eigenständige Lernwebseiten für Softwareentwicklung, Übungen und Wissensfragen.','study-art','Studium öffnen')]
def preview(kind):
    if kind=='workspace-art':
        return '<svg viewBox="0 0 640 360" aria-hidden="true"><defs><linearGradient id="wr" x2="1" y2="1"><stop stop-color="#213649"/><stop offset="1" stop-color="#0b1019"/></linearGradient></defs><rect width="640" height="360" fill="url(#wr)"/><path d="M75 90L320 24 565 90V254L320 337 75 254Z" fill="#192832" stroke="#6b8495"/><path d="M75 90L320 174 565 90M320 174V337" fill="none" stroke="#698293"/><path d="M147 227L320 167 492 227 320 288Z" fill="#776557" stroke="#c6a889"/><path d="M147 227V268L320 329 492 268V227" fill="#303d44" stroke="#728791"/><rect x="220" y="95" width="200" height="124" rx="9" fill="#10181e" stroke="#b6c8c9" stroke-width="4"/><rect x="232" y="107" width="176" height="100" rx="3" fill="#315e60"/><path d="M320 220V243M280 246H360" stroke="#a3b8b8" stroke-width="8"/><rect x="242" y="119" width="32" height="24" rx="3" fill="#ddbb76"/><rect x="242" y="153" width="32" height="24" rx="3" fill="#9bd1d9"/><rect x="283" y="119" width="113" height="71" rx="3" fill="#d8e6e1"/><path d="M300 138H380M300 150H366M300 162H375" stroke="#557a7d" stroke-width="3"/><text x="30" y="36" fill="#d4e4e9" font-size="15" font-family="system-ui">VIRTUELLER RAUM / ILLUSTRATION</text></svg>'
    if kind=='computer-art':
        return '<svg viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#0b1720"/><rect x="34" y="30" width="572" height="300" rx="13" fill="#315e60" stroke="#8da7a9" stroke-width="3"/><rect x="45" y="41" width="550" height="33" fill="#d6d4ca"/><text x="58" y="63" font-size="14" font-family="monospace" fill="#20333b">MASCHINE OS / DESKTOP</text><g font-family="system-ui" font-size="15" fill="#f3f6f7"><rect x="67" y="99" width="45" height="32" rx="5" fill="#e4c078"/><text x="66" y="151">Ordner</text><rect x="67" y="171" width="45" height="32" rx="5" fill="#a5d5e7"/><text x="66" y="224">E-Mail</text><rect x="67" y="243" width="45" height="32" rx="5" fill="#a7d5a5"/><text x="66" y="296">Aufgaben</text></g><rect x="166" y="99" width="410" height="206" fill="#e2ded1" stroke="#102b30" stroke-width="3"/><rect x="170" y="103" width="402" height="30" fill="#164b65"/><text x="184" y="124" font-family="monospace" font-size="15" fill="white">MEIN ARBEITSBEREICH</text><g font-family="system-ui" font-size="17" fill="#263c42"><text x="188" y="164">Projektanfrage</text><text x="188" y="198">Eigene Textdateien</text><text x="188" y="232">Lernanwendungen</text><text x="188" y="266">Arcade</text></g><text x="40" y="349" font-family="system-ui" font-size="12" fill="#b9c9d4">SCHEMATISCHE ANSICHT</text></svg>'
    return '<svg viewBox="0 0 640 360" aria-hidden="true"><rect width="640" height="360" fill="#141b30"/><g stroke="#8895cd" fill="#222e49"><rect x="38" y="54" width="270" height="111" rx="12"/><rect x="332" y="54" width="270" height="111" rx="12"/><rect x="38" y="188" width="270" height="111" rx="12"/><rect x="332" y="188" width="270" height="111" rx="12"/></g><g font-family="system-ui" fill="#dce5fa" font-size="19" font-weight="600"><text x="62" y="92">Lerncockpit</text><text x="356" y="92">Engineering Campus</text><text x="62" y="226">Knowledge Quest</text><text x="356" y="226">Learning Universe</text></g><g stroke="#a9b5ed" stroke-width="4" fill="none" stroke-linecap="round"><path d="M65 124H186M65 139H232M360 125H493M360 140H550M65 257H201M65 272H250M360 257H521M360 272H470"/></g><text x="39" y="32" font-family="system-ui" font-size="14" fill="#b4c3f4">SOFTWAREENTWICKLUNG / VIER LERNPLATTFORMEN</text><text x="40" y="335" font-family="system-ui" font-size="12" fill="#b4c3f4">ILLUSTRATION DER VERKNÜPFTEN ANWENDUNGEN</text></svg>'
import html
cardhtml=''.join('<a class="mos-entry-card" href="./'+path+'">'+preview(kind)+'<div><h3>'+html.escape(name)+'</h3><p>'+html.escape(desc)+'</p><strong>'+html.escape(cta)+' ↗</strong></div></a>' for path,name,desc,kind,cta in cards)
block='<section class="solid mos-practice mos-workspace-entry" id="arbeitswelt"><div class="wrap"><div class="sec-head"><span class="eyebrow">Mehr erfahren / interaktive Softwareprojekte</span><h2 class="h2">Nicht nur ansehen. <em>Selbst ausprobieren.</em></h2><p class="lead">Wählen Sie einen der drei direkten Zugänge. Alle Anwendungen bleiben Teil dieses Portfolios.</p></div><div class="mos-entry-grid">'+cardhtml+'</div></div></section>'
assert '<section class="solid mos-practice" id="praxis">' in s
s=s.replace('<section class="solid mos-practice" id="praxis">',block+'<section class="solid mos-practice" id="praxis">',1)
s=s.replace('</head>','<link rel="stylesheet" href="./workspace/entry.css"></head>',1)
assert 'beatbox' not in s.lower() and s.count('id="arbeitswelt"')==1
p.write_text(s)
shutil.copyfile(src/'entry.css',out/'entry.css')
print('V56: direct navigation, hero shortcuts and three illustrated project entries before practice examples')
