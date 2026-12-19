// Codrops PixelTransition Overlay: upstream engine unchanged, navigation adapter by MASCHINE OS.
import { Overlay } from './pixel-overlay.mjs';
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const token='mos-pixel-next',root=document.createElement('div');
root.id='mos-pixel-overlay';root.setAttribute('aria-hidden','true');document.body.append(root);
const overlay=new Overlay(root,{rows:8,columns:14});
const cells=overlay.cells.flat().map(c=>c.DOM.el);
let busy=false;
const config=(reverse=false)=>({transformOrigin:reverse?'50% 100%':'50% 0%',duration:.34,ease:'power3.inOut',stagger:i=>.025*((reverse?7-overlay.cells.flat()[i].row:overlay.cells.flat()[i].row)+(i%5)*.4)});
function release(){busy=false;root.classList.remove('active');root.style.opacity='0'}
function safe(fn){try{fn()}catch(e){console.warn('MASCHINE OS navigation',e);release()}}
async function navigate(action,{leave=false}={}){
 if(busy)return;
 if(reduced.matches){safe(action);return}
 busy=true;root.classList.add('active');
 const deadline=setTimeout(()=>{if(busy){safe(action);release()}},2300);
 try{
  await overlay.show(config());if(!busy)return;
  safe(action);
  if(!leave)await overlay.hide(config(true));
 }catch(e){console.warn('Pixel transition fallback',e);if(busy)safe(action)}
 finally{clearTimeout(deadline);if(!leave)release()}
}
window.mosPixelTransition=cb=>navigate(cb);
document.documentElement.dataset.pixelTransition='ready';
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-mos-transition]');
 if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||a.target==='_blank'||a.hasAttribute('download'))return;
 const url=new URL(a.href,location.href);if(url.origin!==location.origin)return;
 e.preventDefault();
 navigate(()=>{try{sessionStorage.setItem(token,url.pathname)}catch{}location.assign(url.href)},{leave:true});
});
addEventListener('pageshow',()=>{if(busy)release()});
try{
 if(sessionStorage.getItem(token)===location.pathname){
  sessionStorage.removeItem(token);
  if(!reduced.matches){busy=true;root.classList.add('active');gsap.set(root,{opacity:1});gsap.set(cells,{scale:1.01,opacity:1});overlay.hide(config(true)).finally(release);setTimeout(release,1800)}
 }
}catch{}
