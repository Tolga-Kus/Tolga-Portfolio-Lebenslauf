// Official Lusion WebGL-Scroll-Sync shader, unchanged. Local gallery adapter.
import * as T from '../vendor/three.module.js';
import {vertexShader,fragmentShader} from '../upstream/lusion-scroll-shaders.mjs';
const gallery=document.querySelector('.work-gallery-wrapper');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(gallery&&!reduced.matches&&matchMedia('(hover:hover) and (pointer:fine)').matches){
 const cards=[...gallery.querySelectorAll('.work-card')];let renderer=null,material,scene,camera,mesh,active=null,texture=null,raf=0,visible=false,lastY=scrollY,lastTime=0,strength=0,pulse=0,disposed=false,cachedKey='';
 try{
  renderer=new T.WebGLRenderer({alpha:true,antialias:false,powerPreference:'low-power'});
  renderer.setPixelRatio(1);
  renderer.domElement.className='mos-lusion-image';renderer.domElement.setAttribute('aria-hidden','true');
  renderer.setClearColor(0,0);
  scene=new T.Scene();camera=new T.Camera();
  material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{u_resolution:{value:new T.Vector2(1,1)},u_scrollOffset:{value:new T.Vector2()},u_domXY:{value:new T.Vector2()},u_domWH:{value:new T.Vector2(1,1)},u_texture:{value:null},u_rands:{value:new T.Vector4(.12,.43,.75,.9)},u_strength:{value:0},u_time:{value:0},u_id:{value:1}},depthWrite:false,depthTest:false});
  mesh=new T.Mesh(new T.PlaneGeometry(1,1),material);mesh.frustumCulled=false;scene.add(mesh);
  const surface=document.createElement('canvas'),ctx=surface.getContext('2d',{alpha:false});
  function prepare(card){
   const img=card.querySelector('img'),host=card.querySelector('.work-card-window');
   if(!img||!host||!img.complete||!img.naturalWidth)return false;
   const box=host.getBoundingClientRect(),w=Math.max(1,Math.round(box.width)),h=Math.max(1,Math.round(box.height)),key=img.currentSrc+'|'+w+'x'+h;
   if(cachedKey!==key){
    const scale=Math.min(1,960/Math.max(w,h)),sw=Math.max(1,Math.round(w*scale)),sh=Math.max(1,Math.round(h*scale));
    surface.width=sw;surface.height=sh;const ratio=Math.max(sw/img.naturalWidth,sh/img.naturalHeight),iw=img.naturalWidth*ratio,ih=img.naturalHeight*ratio;
    ctx.drawImage(img,(sw-iw)/2,(sh-ih)/2,iw,ih);
    texture?.dispose();texture=new T.CanvasTexture(surface);texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;material.uniforms.u_texture.value=texture;
    renderer.setSize(sw,sh,false);material.uniforms.u_resolution.value.set(sw,sh);material.uniforms.u_domWH.value.set(sw,sh);material.uniforms.u_id.value=cards.indexOf(card)+1;cachedKey=key;
   }
   if(renderer.domElement.parentNode!==host)host.append(renderer.domElement);
   return true
  }
  function frame(now){
   raf=0;if(disposed||!visible||document.hidden||reduced.matches)return;
   const dt=Math.max(16,now-lastTime);lastTime=now;const v=Math.min(.18,Math.abs(scrollY-lastY)/dt*.035);lastY=scrollY;
   pulse*=.87;strength+=(Math.max(v,pulse)-strength)*.22;
   const card=active||gallery.querySelector('.work-card.active')||cards[0];
   if(card&&strength>.004&&prepare(card)){
    material.uniforms.u_strength.value=Math.min(.16,strength);material.uniforms.u_time.value=now/1000;material.uniforms.u_rands.value.set(.15,.43,(Math.floor(now/85)%19)/19,.9);
    renderer.render(scene,camera);renderer.domElement.style.opacity=String(Math.min(.9,strength*7));
   }else renderer.domElement.style.opacity='0';
   if(strength>.004||pulse>.004||v>.004)raf=requestAnimationFrame(frame);
  }
  function wake(p=0){pulse=Math.max(pulse,p);if(!raf&&visible&&!document.hidden)raf=requestAnimationFrame(frame)}
  cards.forEach(card=>{card.addEventListener('mouseenter',()=>{active=card;cachedKey='';wake(.14)});card.addEventListener('mouseleave',()=>{active=null;wake(.04)})});
  addEventListener('scroll',()=>wake(.075),{passive:true});
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){lastY=scrollY;wake(.05)}else{cancelAnimationFrame(raf);raf=0;renderer.domElement.style.opacity='0'}},{rootMargin:'80px'}).observe(gallery);
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();disposed=true;renderer.domElement.remove();document.documentElement.dataset.lusion='fallback'});
  document.documentElement.dataset.lusion='ready';
 }catch(e){renderer?.dispose();console.warn('Lusion gallery fallback',e);document.documentElement.dataset.lusion='fallback'}
}
