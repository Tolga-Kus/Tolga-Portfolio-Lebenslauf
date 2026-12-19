import { parseTemplate } from './template.mjs';
import { makePreview, receiveDraft } from './jarvis-preview.mjs';
const status=document.querySelector('#status'), frame=document.querySelector('#preview');
const root=new URL('../../design-engine/',location.href);
async function get(path){const res=await fetch(new URL(path,root),{credentials:'omit',cache:'no-store'});if(!res.ok)throw Error('Design-Engine nicht erreichbar');return res}
async function importDraft(draft){
  status.textContent='Gestaltung wird aus der bestehenden Design-Engine aufgebaut …';
  try {
    const [registry,markup]=await Promise.all([get('registry.json').then(r=>r.json()),get('templates/murmur/index.html').then(r=>r.text())]);
    const templates=new Map([['murmur',parseTemplate('murmur',markup)]]);
    let {html}=makePreview(draft,registry,templates,root.href);
    // Embed same-site fonts, since an opaque-origin sandbox may not load them by CORS.
    const fonts=[...new Set(html.match(/https:\/\/maschine-os-portfolio-preview\.onrender\.com\/design-engine\/fonts\/[\w.-]+\.woff2/g)||[])];
    for(const url of fonts){
      const response=await fetch(url,{credentials:'omit'});
      if(!response.ok)throw Error('Design-Schrift fehlt');
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;response.blob().then(x=>reader.readAsDataURL(x)).catch(reject)});
      html=html.replaceAll(url,data);
    }
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Vorschau nicht geladen')),10000);
      frame.addEventListener('load',()=>{clearTimeout(timer);resolve()},{once:true});
      frame.srcdoc=html;
      frame.hidden=false;
    });
    status.textContent='Entwurf übernommen · Bilder sind Beispielmotive, Kontaktdaten und Freigabe offen.';
    document.querySelector('#controls').hidden=false;
  }catch(e){frame.hidden=true;status.textContent='Vorschau konnte nicht erzeugt werden. Bitte erneut aus MASCHINE OS öffnen.';throw e}
}
const desktop=document.querySelector('#desktop'),mobile=document.querySelector('#mobile');
function size(isMobile){frame.classList.toggle('mobile',isMobile);desktop.setAttribute('aria-pressed',String(!isMobile));mobile.setAttribute('aria-pressed',String(isMobile))}
desktop.addEventListener('click',()=>size(false));mobile.addEventListener('click',()=>size(true));
if(!receiveDraft(window,importDraft))status.textContent='Öffne diese Vorschau aus einem gespeicherten Landingpage-Entwurf in MASCHINE OS.';
