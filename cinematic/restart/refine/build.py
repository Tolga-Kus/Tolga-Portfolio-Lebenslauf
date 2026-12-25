from pathlib import Path
from html import escape
import json,re,shutil,hashlib
from quickstart import add_quickstart
root=Path('public');src=Path('cinematic/restart/refine');out=root/'lumen-assets';art=root/'cinematic-assets/solutions';art.mkdir(exist_ok=True)
data=json.loads((src/'content.json').read_text());services=json.loads(Path('cinematic/restart/home/services.json').read_text());names={v[0]:v[1] for v in services}
assert len(data)==10 and len({d['id'] for d in data})==10
e=lambda s:escape(str(s),quote=True)
# Purpose-built vector illustrations, each has its own composition and concrete sample data.
def draw(d):
    k=d['id'];c=d['color'];a=[]
    def rect(x,y,w,h,fill='#111d2a',stroke='#3b5365',r=12):
        return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"/>'
    def txt(x,y,s,size=21,fill='#e8f0f8',weight=500):
        return f'<text x="{x}" y="{y}" font-family="system-ui,Arial,sans-serif" font-size="{size}" fill="{fill}" font-weight="{weight}">{e(s)}</text>'
    def line(x,y,x2,y2,stroke=c,w=2):
        return f'<path d="M{x} {y}L{x2} {y2}" stroke="{stroke}" stroke-width="{w}" stroke-linecap="round" fill="none"/>'
    def dot(x,y,r=5,fill=c):return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}"/>'
    def panel(x,y,w,h,title,rows):
        p=rect(x,y,w,h)+txt(x+20,y+34,title,18,c,700)+line(x+16,y+50,x+w-16,y+50,'#3b5365')
        for i,v in enumerate(rows):
            p+=dot(x+23,y+82+i*36,4)+txt(x+38,y+89+i*36,v,17)
        return p
    if k=='logistik':
        for i in range(3):
            x=58+i*132
            a.append(rect(x,128,112,222,'#162a32','#72929a',5))
            for j in range(3):
                y=145+j*65;a.append(line(x+6,y+50,x+106,y+50,'#8ba8ab'))
                for n in range(2):a.append(rect(x+12+n*47,y,40,44,c if j==1 and i==1 else '#375563','#9ab0b5',3))
        a.append('<path d="M48 383H459" stroke="#607787" stroke-width="23"/><path d="M48 383H459" stroke="#9bdce3" stroke-width="2" stroke-dasharray="14 12"/>')
        a.append(panel(500,132,410,222,'WARENEINGANG / ABGLEICH',d['rows']))
        a.append(rect(500,369,410,58,'#28332a','#a7d39b')+txt(522,405,'Prüfung vor Buchung',23,'#d0ecac'))
    elif k=='office':
        a.append(panel(55,128,350,278,'POSTEINGANG',['Liefertermin angefragt','Bestellnummer fehlt','Frist: heute']))
        a.append(line(405,265,448,265)+dot(448,265))
        a.append(rect(460,105,450,330,'#152431','#638597'))
        a.append(txt(485,145,'ANTWORTENTWURF',20,c,700))
        for i,w in enumerate([340,375,290,320,220]):a.append(line(488,184+25*i,488+w,184+25*i,'#7f9aaf',4))
        a.append(rect(485,339,400,64,'#243b43',c)+txt(505,377,'Zur Freigabe vorlegen',22,c,650))
    elif k=='sales':
        for i,(label,v) in enumerate(zip(['ANFRAGE','ANALYSE','ANGEBOT'],d['rows'])):
            x=55+i*300;a.append(rect(x,146,265,245,'#17242f','#577789')+txt(x+20,184,label,19,c,700))
            a.append(rect(x+18,207,229,100,'#0e1925','#344c60')+txt(x+30,243,v,16))
            a.append(line(x+35,267,x+210,267,'#7893a8',3)+rect(x+18,329,229,39,'#2d3f43',c)+txt(x+32,354,['Erfasst','Geprüft','Entwurf'][i],17,c))
            if i<2:a.append(line(x+265,269,x+300,269)+dot(x+284,269))
    elif k=='shop':
        a.append(rect(58,119,330,303,'#172832','#587586'))
        a.append('<path d="M95 188l127-56 127 56v123l-127 59-127-59z" fill="#263e4d" stroke="#91b9b2" stroke-width="2"/><path d="M95 188l127 59 127-59M222 247v123" fill="none" stroke="#91b9b2" stroke-width="2"/>')
        a.append(panel(420,119,490,222,'PRODUKT / MOS-01',d['rows']))
        a.append(rect(420,358,490,64,'#26392e',c)+txt(445,397,'Zielshop und Preis bestätigen',22,c))
    elif k=='social':
        for i,(label,sub) in enumerate([('KURZVIDEO','9:16'),('BEITRAG','1:1'),('CAPTION','Text')]):
            x=60+i*295;y=113+(i%2)*30;a.append(rect(x,y,250,305,'#132331','#657487',26))
            a.append(txt(x+20,y+37,label,17,c,700)+rect(x+20,y+54,210,145,'#29394e','#6e8197'))
            if i==0:a.append(f'<path d="M{x+98} {y+91}l65 36-65 36z" fill="{c}"/>')
            elif i==1:a.append(f'<circle cx="{x+118}" cy="{y+124}" r="45" fill="none" stroke="{c}" stroke-width="8"/>')
            else:
                for j in range(4):a.append(line(x+40,y+86+j*25,x+200-j*9,y+86+j*25,c,4))
            a.append(txt(x+20,y+230,sub,19)+rect(x+20,y+251,210,30,'#253c3c',c)+txt(x+30,y+272,'Entwurf',15,c))
    elif k=='web':
        a.append(rect(55,107,580,314,'#121f2b','#70899a'))
        a.append(rect(55,107,580,37,'#273b48','#70899a'))
        for i in range(3):a.append(dot(76+i*17,126,4))
        a.append(txt(85,184,'IHR ANGEBOT',23,c,750)+txt(85,219,'Ein klarer Kundenweg.',27))
        a.append(rect(85,241,250,45,'#9b93ec','#b5b2ff')+txt(102,270,'Mehr erfahren',18,'#11172b',700))
        a.append(rect(369,161,235,222,'#1b2b42','#5f729b')+txt(391,198,'Fallbeispiel',20,c))
        for i in range(4):a.append(line(392,225+28*i,577,225+28*i,'#627b96',4))
        a.append(panel(666,170,244,198,'KUNDENWEG',['Leistung','Nachweis','Kontakt']))
    elif k=='dev':
        a.append(rect(54,109,856,311,'#0a1422','#5a7791'))
        a.append(rect(54,109,856,42,'#263647','#5a7791')+txt(78,136,'review / workflow.ts',17,c))
        for i,(v,col) in enumerate([('  const record = validate(input);','#9ab8cd'),('- submit(record);','#ff9e9a'),('+ const draft = prepare(record);','#96e0aa'),('+ await review(draft);','#96e0aa'),('  return draft;','#9ab8cd')]):
            y=185+i*41
            if i in (1,2,3):a.append(rect(73,y-25,810,34,'#301d29' if i==1 else '#19342c','none',3))
            a.append(txt(86,y,str(i+1),17,'#8497ab')+txt(135,y,v,21,col))
        a.append(rect(73,378,810,30,'#223b3b',c)+txt(91,399,'DIFF VALIDiert  /  REVIEW OFFEN',16,c))
    elif k=='automation':
        pos=[(58,203),(270,125),(270,302),(508,203),(737,125),(737,302)]
        for u,v in [(0,1),(0,2),(1,3),(2,3),(3,4),(3,5)]:a.append(line(pos[u][0]+82,pos[u][1]+42,pos[v][0]+82,pos[v][1]+42,'#72b7ae',3))
        for i,(x,y) in enumerate(pos):
            a.append(rect(x,y,170,86,'#263f3e' if i==3 else '#162b33',c)+dot(x+23,y+22)+txt(x+20,y+58,['TRIGGER','DATEN','REGEL','FREIGABE','ERGEBNIS','FEHLERPFAD'][i],18,c,700))
    elif k=='production':
        a.append(rect(56,112,548,307,'#16242e','#667b88'))
        for i in range(3):
            x=76+i*170;a.append(rect(x,146,151,108,'#2b3b48','#83939e')+txt(x+12,177,'SZENE 0'+str(i+1),16,c))
            a.append(f'<path d="M{x+23} 236l37-36 35 20 33-32" stroke="{c}" stroke-width="3" fill="none"/>')
        for i,col in enumerate([c,'#667e8c','#9e83b4']):
            a.append(rect(76,282+i*37,507-(i*70),25,col,'none',4))
        a.append(panel(635,152,275,222,'EXPORT',['Video','Karussell','Freigabe']))
    else:
        a.append(rect(52,116,856,305,'#111e29','#607e8e'))
        for i,(title,rows) in enumerate([('AUFTRÄGE',['#104 / Analyse','#105 / Prüfung']),('FREIGABEN',['Entwurf prüfen','Entscheidung offen']),('ERGEBNIS',['Protokoll','Beleg zuordnen'])]):
            x=72+i*277;a.append(panel(x,145,258,220,title,rows))
        a.append(rect(72,378,811,29,'#253932',c)+txt(88,399,'AUFTRAG → ENTWURF → FREIGABE → BELEG',16,c))
    svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540" role="img" aria-label="{e(d["title"])}"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#08111c"/><stop offset="1" stop-color="#203442"/></linearGradient><radialGradient id="glow"><stop stop-color="{c}" stop-opacity=".17"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" stroke="#a9c5d8" stroke-opacity=".065" fill="none"/></pattern></defs><rect width="960" height="540" fill="url(#bg)"/><rect width="960" height="540" fill="url(#grid)"/><ellipse cx="760" cy="210" rx="290" ry="240" fill="url(#glow)"/>{txt(55,49,names[k].upper(),23,c,750)}{txt(55,80,"MASCHINE OS / PROZESSBEISPIEL",15,"#a4b9cc")}{ "".join(a)}{line(55,461,910,461,"#536b7d")}{txt(55,495,"ILLUSTRATION · BEISPIELDATEN · KEIN LIVE-SCREENSHOT",15,"#a5bacd")}</svg>'
    return svg
for d in data:(art/(d['id']+'.svg')).write_text(draw(d))
assert len({hashlib.sha256(p.read_bytes()).hexdigest() for p in art.glob('*.svg')})==10
p=root/'index.html';s=p.read_text()
def sub(pattern,repl):
    global s
    s,n=re.subn(pattern,lambda m:repl,s,count=1,flags=re.S);assert n==1,pattern
# Simple entry, only two calls to action. Keep the original Lumen canvas and motion.
s=s.replace('<h1 class="display">Weniger Routine. <em>Mehr Wirkung.</em></h1>','<h1 class="display">Weniger Arbeit.<br><em>Mehr Überblick.</em></h1>')
s=s.replace('Wir entwickeln individuelle Software und KI-gestützte Prozesse, die wiederkehrende Arbeit vereinfachen, Fehler sichtbar machen und digitale Kundenwege verbessern.','Individuelle Software und KI-Automatisierung für Unternehmen. Wir verbinden Ihre Abläufe – vom Posteingang über Lager und Vertrieb bis zur digitalen Kundenanfrage.')
sub(r'<div class="telemetry"[^>]*>.*?</div></div><p class="mos-proof-note">.*?</p>', '<div class="mos-value-line" data-hero-fade><span>Weniger manuelle Schritte</span><span>Klare Freigaben</span><span>Messbarer Pilot</span></div>')
s=s.replace('Lösungen entdecken ↘','Leistungen entdecken ↓').replace('Projekt besprechen</a>','Projekt anfragen</a>')
s=add_quickstart(s)
# Replace long repeated text with a practical question and three problem links.
sub(r'<section class="statement"[^>]*>.*?</section>','''<section class="statement" data-gl><div class="wrap"><span class="eyebrow">01 / Ihr Arbeitsalltag</span><p class="fill-text">Wie viel Zeit verliert Ihr Team mit <em>Suchen, Übertragen und Nachfragen?</em></p><div class="mos-problem-row"><a href="#dienstleistungen"><b>Mehrfach erfassen</b><span>Daten aus E-Mails, Listen und Systemen abgleichen.</span></a><a href="#praxis"><b>Fehler zu spät sehen</b><span>Abweichungen erkennen, bevor sie Nacharbeit verursachen.</span></a><a href="#kontakt"><b>Anfragen bleiben liegen</b><span>Den nächsten Arbeitsschritt klar vorbereiten.</span></a></div><div class="statement-foot"><span>Wir beginnen bei Ihrem Prozess, nicht bei einer langen Liste von Technologien.</span></div></div></section>''')
# Ten distinct diagrams, with a concise benefit first. Each detailed page and case remain linked.
cards=[]
for i,d in enumerate(data):
    k=d['id']
    cards.append(f'<article class="cell spot s2 home-card"><a class="mos-service-art" href="./business/{k}.html"><img loading="lazy" src="./cinematic-assets/solutions/{k}.svg" alt="{e(d["title"])} – Prozessillustration"></a><div class="txt"><span class="mos-proof-note">{e(names[k])}</span><h3>{e(d["title"])}</h3><p class="mos-card-benefit">{e(d["benefit"])}</p><p>{e(d["solution"])}</p><div class="mos-service-links"><a href="./business/{k}.html">Mehr erfahren ↗</a><a href="./functions/fall-{e(d["caseId"])}.html">Fallbeispiel ↗</a></div></div></article>')
sub(r'<section class="features solid edge"[^>]*>.*?</section>','<section class="features solid edge" id="dienstleistungen"><div class="wrap"><div class="sec-head"><span class="eyebrow">02 / Ihre Lösung</span><h2 class="h2" data-split>Was wir für Sie <em>entwickeln.</em></h2><p class="lead">Wählen Sie Ihren Arbeitsbereich. Jede Lösung führt zu einem konkreten Anwendungsfall.</p></div><div class="bento" data-reveal>'+''.join(cards[:3])+'</div><details class="mos-more-services"><summary>Alle weiteren 7 Dienstleistungen ansehen <span>+</span></summary><div class="bento">'+''.join(cards[3:])+'</div></details><div class="mos-section-actions"><a class="btn btn-ghost" href="./business/">Alle Unternehmenslösungen ↗</a><a class="btn btn-primary" href="#kontakt">Meinen Prozess besprechen ↗</a></div></div></section>')
# Three realistic, local deterministic examples. Not a live integration.
demos=[
 dict(id='lager',title='Wareneingang',input=['Bestellung: Artikel A / 120 Stück','Lieferschein: Artikel A / 116 Stück'],result=['Abweichung: 4 Stück fehlen','Klärfall: Liefermenge prüfen','Buchung bleibt zur Freigabe offen'],case='wareneingang',service=names['logistik'],image='logistik',label='Vorgeschlagener Kundenpilot'),
 dict(id='mail',title='Kunden-E-Mail',input=['Betreff: Wo bleibt meine Lieferung?','Bestellnummer: nicht angegeben'],result=['Anfrage: Lieferstatus','Antwortentwurf: Bitte Bestellnummer mitteilen.','Versand erst nach Freigabe'],case='mail',service=names['office'],image='office',label='Beispiel für dokumentierte Entwurfs- und Versandlogik'),
 dict(id='shop',title='Shop-Preisprüfung',input=['Artikel MOS-01: bisher 29 €','Vorschlag: neuer Preis 35 €'],result=['Preisänderung: +6 €','Zielshop muss bestätigt werden','Änderung bleibt zur Freigabe offen'],case='shopify',service=names['shop'],image='shop',label='Beispiel zum dokumentierten Development-Shop-Test')]
demohtml='<section class="solid mos-practice" id="praxis"><div class="wrap"><div class="sec-head"><span class="eyebrow">03 / Selbst erleben</span><h2 class="h2" data-split>So verändert sich <em>ein Arbeitsablauf.</em></h2><p class="lead">Probieren Sie drei Beispiele aus. Die Simulation läuft ausschließlich im Browser und verändert keine externen Systeme.</p></div><div class="mos-demo-tabs" role="group" aria-label="Beispiel auswählen">'+''.join(f'<button type="button" data-demo="{i}" aria-pressed="{str(i==0).lower()}">{e(d["title"])}</button>' for i,d in enumerate(demos))+'</div><div class="mos-demo-layout"><img id="mos-demo-art" src="./cinematic-assets/solutions/logistik.svg" alt="Wareneingang: illustrative Prozessgrafik"><div class="mos-demo-panel"><span id="mos-demo-label">'+e(demos[0]['label'])+'</span><h3>Vorher / Eingaben</h3><ul id="mos-demo-input">'+''.join('<li>'+e(x)+'</li>' for x in demos[0]['input'])+'</ul><button id="mos-demo-run" class="btn btn-primary" type="button">Beispiel prüfen</button><div id="mos-demo-output" hidden><h3>Nachher / Ergebnis</h3><ul id="mos-demo-result"></ul></div><p id="mos-demo-status" role="status">Bereit für eine lokale Beispielprüfung.</p><a id="mos-demo-case" href="./functions/fall-wareneingang.html">Vollständigen Fall ansehen ↗</a><a id="mos-demo-contact" href="#kontakt" data-service="'+e(names['logistik'])+'">Diesen Ablauf anfragen ↗</a></div></div></div><script type="application/json" id="mos-demo-data">'+json.dumps(demos,ensure_ascii=False).replace('<','\\u003c')+'</script></section>'
s=s.replace('<section class="console solid" id="nachweise">',demohtml+'<section class="console solid" id="nachweise">',1)
# Replace visuals in step panels and direct project/branch pages with these unique, explanatory artworks.
for d in data:
    k=d['id']
    s=s.replace('cinematic-assets/business/'+k+'.svg','cinematic-assets/solutions/'+k+'.svg')
    f=root/'business'/f'{k}.html';h=f.read_text()
    h,n=re.subn(r'<section class="section"><img class="detail-image"[^>]*>.*?</section>',lambda m:'<section class="section"><img class="detail-image" src="../cinematic-assets/solutions/'+k+'.svg" alt="'+e(d['title'])+'"><p class="source">Illustrativer Zielprozess mit Beispieldaten, kein Live-Screenshot.</p></section>',h,count=1,flags=re.S);assert n==1,k
    # Replace generic photo-only opening with a useful, nonrepeated project visual; preserve original evidence.
    h=re.sub(r'<section class="section photo-story">.*?</section>','',h,count=1,flags=re.S)
    block='<section class="section"><span class="kicker">Problem · Lösung · Wirkung</span><h2>'+e(d['title'])+'</h2><div class="columns"><div><h3>Heute</h3><p>'+e(d['problem'])+'</p><h3>Mit einem abgestimmten Ablauf</h3><p>'+e(d['solution'])+'</p></div><div><h3>Ihr möglicher Vorteil</h3><p>'+e(d['benefit'])+'</p><h3>So wird der Nutzen geprüft</h3><p>'+e(d['kpi'])+'</p><p class="source">'+e(d['proof'])+' – Umfang und aktuelle Einsatzfähigkeit vor Projektbeginn prüfen.</p><a class="action" href="../functions/fall-'+e(d['caseId'])+'.html">Konkreten Fall öffnen ↗</a></div></div></section>'
    h=h.replace('<section class="section columns">',block+'<section class="section columns">',1);f.write_text(h)
# Prioritize the explanation. Keep the cinematic middle scene but reduce its pinned scroll distance.
s=s.replace('Ein System – für unterschiedliche Geschäftsprozesse.','Für Unternehmen mit wiederkehrenden Aufgaben.')
s=s.replace('Historisch bestätigte Einzelaktionen','Historisch bestätigte Einzelaktionen')
# All secondary links behind a menu; no fixed sidebar taking up the first view.
s=s.replace('<button id="mos-menu-toggle" type="button" aria-controls="mos-sidebar" aria-expanded="false">☰ Menü</button>','<button id="mos-menu-toggle" type="button" aria-controls="mos-sidebar" aria-expanded="false">☰ Mehr erfahren</button>',1)
s=s.replace('<a href="#nachweise">Nachweise</a><a href="#faq">Fragen</a>','<a href="#praxis">Praxisbeispiele</a>',1)
s=s.replace('</head>','<link rel="stylesheet" href="./lumen-assets/refine.css"></head>',1).replace('</body>','<script type="module" src="./lumen-assets/refine.mjs"></script></body>',1)
p.write_text(s)
for n in ['refine.css','refine.mjs']:shutil.copyfile(src/n,out/n)
nav=root/'home-assets/sidebar.mjs';j=nav.read_text();j=j.replace("||document.body.classList.contains('mos-lumen')","");nav.write_text(j)
# Demo contact preselection is updated by the existing listener when clicked.
assert s.count('home-card')==10 and len(list(art.glob('*.svg')))==10 and 'beatbox' not in s.lower()
print('V54: clear funnel entry, collapsed detail navigation, 10 unique process visuals, 10 benefit-led services, 3 browser-only practice examples, 10 project page improvements')
