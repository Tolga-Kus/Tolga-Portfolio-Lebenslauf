// Unified workspace overview. No second chat implementation, no automatic model requests.
export const tools=Object.freeze([
 {id:'chat',title:'Lokale KI',label:'KI-Gespräch',description:'Fragen stellen, Texte schreiben und Ideen entwickeln. Modellstart auf kompatiblen Geräten.',category:'KI'},
 {id:'cloud',title:'Online-KI',label:'KI im Browser',description:'Ohne Modelldownload, sobald der öffentliche Online-Dienst freigeschaltet ist.',category:'KI'},
 {id:'knowledge',title:'Webseitenwissen',label:'52 Portfolio-Einträge',description:'Leistungen, Projekte und dokumentierte Fälle durchsuchen. Kein KI-Download nötig.',category:'Wissen'},
 {id:'advisor',title:'Unternehmensberatung',label:'Projekt & Nutzen',description:'Branche auswählen, Nutzen schätzen und einen Projektbrief vorbereiten.',category:'Arbeit'},
 {id:'documents',title:'Dokumente',label:'PDF & Text',description:'Dateien lokal lesen, Textstellen finden und ausgewählte Auszüge besprechen.',category:'Dateien'},
 {id:'vision',title:'Bilder & OCR',label:'Bildtext & Scan',description:'Bildvorschau, lokale Texterkennung und optionale Online-Bildanalyse.',category:'Dateien'},
 {id:'memory',title:'Meine Chats',label:'Lokales Archiv',description:'Bewusst gespeicherte Gespräche verschlüsselt auf diesem Gerät wieder öffnen.',category:'Arbeit'},
 {id:'agents',title:'Agenten & Aufträge',label:'Lokale Auftragszentrale',description:'Auftrag planen, freigeben, drei regelbasierte Schritte ausführen und prüfen.',category:'Arbeit'}
]);
export function initialMode(value){return tools.some(t=>t.id===value)?value:'overview'}
export function mountWorkspace(root,base,onMode){
 const $=s=>root.querySelector(s),box=$('#workspace-overview'),grid=$('#workspace-tools');
 const mk=(tag,text='')=>{const el=document.createElement(tag);el.textContent=text;return el};
 for(const t of tools){const button=mk('button');button.type='button';button.className='workspace-tool';button.dataset.tool=t.id;button.append(mk('small',t.category+' / '+t.label),mk('strong',t.title),mk('p',t.description),mk('span','Öffnen ↗'));button.onclick=()=>onMode(t.id);grid.append(button)}
 for(const [title,path,description] of [['Unternehmensarbeitsplatz','saas/','Zehn lokale Werkzeuge und fünf Prozessketten'],['Virtuelles 3D-Büro','workspace/','Interaktive Arbeitswelt'],['Computer','workspace/desktop.html','Ordner, Aufgaben, Entwürfe und Spiele'],['Learning Campus','lab/studium.html','Lernen, üben und Wissensfragen']]){
  const a=mk('a');a.className='workspace-destination';a.href=new URL(path,base).href;a.append(mk('strong',title+' ↗'),mk('small',description));$('#workspace-destinations').append(a);
 }
 box.dataset.ready='true';
 return {setMode(mode){const t=tools.find(x=>x.id===mode);$('#workspace-current').textContent=t?t.title:'Arbeitsplatz-Übersicht';}};
}
