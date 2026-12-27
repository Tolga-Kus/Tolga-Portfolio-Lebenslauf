// Adapted from Codrops MagneticButtons src/js/demo1/buttonCtrl.js (MIT).
// Original interpolation and distance utilities are imported unchanged.
import {lerp,distance,getMousePos} from './codrops-utils.mjs';
export function mountMagneticButtons(root){
 if(!root)return;
 const media=matchMedia('(prefers-reduced-motion: no-preference) and (hover:hover) and (pointer:fine)');
 const nodes=[...root.querySelectorAll('.u20-action')].map(el=>({el,tx:0,ty:0}));
 let pos=null,frame=0;
 function reset(){cancelAnimationFrame(frame);frame=0;pos=null;for(const n of nodes){n.tx=n.ty=0;n.el.style.removeProperty('translate')}}
 function tick(){frame=0;if(!media.matches){reset();return}let active=false;
 for(const n of nodes){const r=n.el.getBoundingClientRect();const cx=r.left+r.width/2-n.tx,cy=r.top+r.height/2-n.ty;let x=0,y=0;
 if(pos&&r.width&&r.bottom>0&&r.top<innerHeight&&distance(pos.x,pos.y,cx,cy)<r.width*.7){x=Math.max(-20,Math.min(20,(pos.x-cx)*.3));y=Math.max(-14,Math.min(14,(pos.y-cy)*.3));}
 n.tx=lerp(n.tx,x,.1);n.ty=lerp(n.ty,y,.1);
 if(Math.abs(n.tx-x)>.05||Math.abs(n.ty-y)>.05)active=true;
 if(Math.abs(n.tx)<.05&&Math.abs(n.ty)<.05)n.el.style.removeProperty('translate');else n.el.style.translate=n.tx+'px '+n.ty+'px';
 }if(active)frame=requestAnimationFrame(tick)}
 function queue(){if(!frame)frame=requestAnimationFrame(tick)}
 root.addEventListener('pointermove',e=>{if(media.matches){pos=getMousePos(e);queue()}},{passive:true});
 root.addEventListener('pointerleave',()=>{pos=null;queue()});
 root.addEventListener('focusin',()=>{pos=null;queue()});
 addEventListener('scroll',()=>{pos=null;queue()},{passive:true});
 addEventListener('blur',reset);media.addEventListener('change',reset);
}
