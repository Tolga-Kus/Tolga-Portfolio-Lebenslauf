import {FlowField} from './v26-flow.mjs';
const stage=document.querySelector('.studio-fluid-stage'),canvas=document.querySelector('#studio-fluid-canvas');
if(stage&&canvas){const ctx=canvas.getContext('2d',{alpha:false}),status=document.querySelector('#studio-fluid-state');
if(ctx){const f=new FlowField(144,88);canvas.width=f.w;canvas.height=f.h;const im=ctx.createImageData(f.w,f.h),motion=matchMedia('(prefers-reduced-motion: reduce)');let visible=false,paused=false,frame=0,last=0,clock=0,prior=null;
const palette=[[.23,.5,1.8],[1.45,.24,.92],[.4,1.3,1.1],[1.7,1.3,.65]];
const draw=()=>{f.paint(im.data);ctx.putImageData(im,0,0);stage.classList.add('is-live')};
function pulse(){for(let i=0;i<5;i++){const a=i*6.283/5+clock*.1;f.inject(f.w*.5+Math.cos(a)*25,f.h*.5+Math.sin(a)*16,-Math.sin(a)*4,Math.cos(a)*4,palette[i%4],9)}draw()}
function tick(now){frame=0;if(!visible||paused||motion.matches)return;const dt=last?now-last:33;if(dt<29){queue();return}last=now;clock+=.033;const a=clock*.75;f.inject(f.w*(.5+.25*Math.cos(a)),f.h*(.5+.28*Math.sin(a)),-Math.sin(a)*.38,Math.cos(a)*.38,palette[Math.floor(clock/6)%4].map(x=>x*.08),5);f.step(Math.min(1.5,dt/33));draw();queue()}
function queue(){if(!frame&&visible&&!paused&&!motion.matches)frame=requestAnimationFrame(tick)}
const stop=()=>{cancelAnimationFrame(frame);frame=0;last=0};
function input(e){const rect=canvas.getBoundingClientRect();const x=(e.clientX-rect.left)/rect.width*f.w,y=(e.clientY-rect.top)/rect.height*f.h;const dx=prior?Math.max(-6,Math.min(6,(x-prior.x)*.42)):0,dy=prior?Math.max(-6,Math.min(6,(y-prior.y)*.42)):0;prior={x,y};f.inject(x,y,dx,dy,palette[Math.floor(clock/4)%4],5);if(paused||motion.matches){f.step();draw()}else queue()}
canvas.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)input(e)},{passive:true});canvas.addEventListener('pointerdown',input,{passive:true});canvas.addEventListener('pointerleave',()=>{prior=null});canvas.addEventListener('pointerup',()=>{prior=null});canvas.addEventListener('pointercancel',()=>{prior=null});
const obs=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible){last=0;queue()}else stop()});obs.observe(stage);
const pauseBtn=stage.querySelector('[data-fluid="pause"]');stage.addEventListener('click',e=>{const action=e.target.closest('[data-fluid]')?.dataset.fluid;if(action==='pulse'){pulse();queue()}else if(action==='reset'){f.reset();pulse()}else if(action==='pause'){paused=!paused;pauseBtn.setAttribute('aria-pressed',String(paused));pauseBtn.textContent=paused?'Fortsetzen':'Pause';status.textContent=paused?'PAUSIERT':'LIVE FLUID';if(paused)stop();else queue()}});
function updateMotion(){status.textContent=motion.matches?'MANUELLER MODUS':'LIVE FLUID';pauseBtn.disabled=motion.matches;if(motion.matches)stop();else queue()}motion.addEventListener('change',updateMotion);pulse();updateMotion();
}}
