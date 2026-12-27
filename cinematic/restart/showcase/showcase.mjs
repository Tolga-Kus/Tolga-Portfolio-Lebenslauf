// Masked pinned reveal adapted from Showcase.jsx, MIT JasonDebnath001. Media and typography are MASCHINE OS.
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),desktop=matchMedia('(min-width: 801px)');
const section=document.querySelector('#showcase'),video=section.querySelector('video');
const images=[...document.querySelectorAll('.screen-stack img')],chapters=[...document.querySelectorAll('.feature-copy article')];
let index=-1;
function select(i){if(i===index||!chapters[i])return;index=i;images.forEach((img,j)=>img.classList.toggle('active',i===j));document.querySelector('#screen-count').textContent=String(i+1).padStart(2,'0')+' / '+String(chapters.length).padStart(2,'0');document.querySelector('#screen-title').textContent=chapters[i].querySelector('h2').textContent;document.querySelector('.progress i').style.width=(i+1)/chapters.length*100+'%';document.documentElement.dataset.showcaseProject=String(i+1)}
select(0);
const io=new IntersectionObserver(([entry])=>{if(entry.isIntersecting&&!reduced.matches&&!document.hidden)video.play().catch(()=>{});else video.pause()},{threshold:.1});io.observe(section);
if(window.gsap&&window.ScrollTrigger){gsap.registerPlugin(ScrollTrigger);const media=gsap.matchMedia();media.add('(min-width:801px) and (prefers-reduced-motion:no-preference)',()=>{
const timeline=gsap.timeline({scrollTrigger:{trigger:'#showcase',start:'top 65px',end:'+=150%',scrub:1,pin:true}});
timeline.to('.mask svg',{scale:1.1,transformOrigin:'50% 50%'}).to('.mask',{scale:4.7,opacity:0}).to('#showcase .content',{opacity:1,y:0,ease:'power1.in'});
gsap.fromTo('.display',{scale:.88},{scale:1,scrollTrigger:{trigger:'.features',start:'top bottom',end:'top 65px',scrub:1}});
return()=>{};
});}
let queued=false;function update(){queued=false;const y=innerHeight*(desktop.matches?.55:.72);let nearest=0,best=Infinity;chapters.forEach((a,i)=>{const r=a.getBoundingClientRect(),d=Math.abs((r.top+r.bottom)/2-y);if(d<best){best=d;nearest=i}});select(nearest)}
addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(update)}},{passive:true});addEventListener('resize',update);document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause()});reduced.addEventListener('change',()=>{if(reduced.matches)video.pause()});document.documentElement.dataset.showcaseReady='true';
