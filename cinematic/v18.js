
(()=>{'use strict';const root=document.querySelector('#v18');if(!root)return;
const q=s=>root.querySelector(s),reduce=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:1000px)');
if(reduce.matches)return;
const hero=q('.v18-hero'),stage=q('.v18-stage'),image=q('.v18-hero-image'),canvas=q('.v18-gl'),film=q('.v18-film'),video=q('.v18-film video');
let p=0,gl=null,draw=null;
function shader(){try{gl=canvas.getContext('webgl',{alpha:false,antialias:false});if(!gl)return;
const compile=(type,source)=>{let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
const pr=gl.createProgram();gl.attachShader(pr,compile(gl.VERTEX_SHADER,'attribute vec2 a; varying vec2 uv; void main(){uv=(a+1.0)*.5;gl_Position=vec4(a,0.,1.);}'));gl.attachShader(pr,compile(gl.FRAGMENT_SHADER,'precision mediump float; varying vec2 uv; uniform sampler2D tex; uniform vec2 crop; uniform float p; void main(){vec2 v=(uv-.5)*crop/(1.+p*.22)+.5;v.y+=p*.035;v.x+=sin(v.y*7.+p*3.)*p*.016;vec3 c=texture2D(tex,clamp(v,0.,1.)).rgb;gl_FragColor=vec4(c,1.);}'));gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error('link');gl.useProgram(pr);
const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
const u=gl.getUniformLocation(pr,'p'),crop=gl.getUniformLocation(pr,'crop');
draw=()=>{const d=Math.min(devicePixelRatio||1,1.5),w=Math.max(1,Math.round(canvas.clientWidth*d)),h=Math.max(1,Math.round(canvas.clientHeight*d));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}gl.viewport(0,0,w,h);const ratio=(w/h)/(image.naturalWidth/image.naturalHeight);gl.uniform2f(crop,Math.min(1,ratio),Math.min(1,1/ratio));gl.uniform1f(u,p);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)};
draw();canvas.classList.add('ready');canvas.addEventListener('webglcontextlost',()=>{canvas.classList.remove('ready');draw=null;});
}catch(e){canvas.classList.remove('ready');draw=null;}}
if(wide.matches){if(image.complete&&image.naturalWidth)shader();else image.addEventListener('load',shader,{once:true});}
if(!window.gsap||!window.ScrollTrigger)return;
gsap.registerPlugin(ScrollTrigger);const mm=gsap.matchMedia();
mm.add('(prefers-reduced-motion: no-preference)',()=>{gsap.from(q('.v18-hero-copy').querySelectorAll('h1 b'),{yPercent:115,duration:1.25,stagger:.13,ease:'power4.out'});gsap.utils.toArray('.v18-project figure').forEach(el=>{gsap.fromTo(el,{clipPath:'inset(12% 0 12% 0)'},{clipPath:'inset(0% 0 0% 0)',ease:'none',scrollTrigger:{trigger:el,start:'top 94%',end:'top 36%',scrub:1}});gsap.fromTo(el.querySelector('img'),{scale:1.16},{scale:1,ease:'none',scrollTrigger:{trigger:el,start:'top bottom',end:'bottom top',scrub:1}});});});
mm.add('(min-width:1000px) and (prefers-reduced-motion: no-preference)',()=>{root.classList.add('motion');
const state={p:0};gsap.to(state,{p:1,ease:'none',scrollTrigger:{trigger:hero,start:'top 65px',end:'bottom bottom',scrub:.65},onUpdate:()=>{p=state.p;if(draw)draw();else gsap.set(image,{scale:1+p*.22});}});
gsap.to(q('.v18-hero-copy'),{y:-100,opacity:.2,ease:'none',scrollTrigger:{trigger:hero,start:'top 65px',end:'bottom bottom',scrub:.5}});
let last=0;ScrollTrigger.create({trigger:film,start:'top 65px',end:'bottom bottom',scrub:true,onUpdate:self=>{if(!video.paused||video.seeking||!Number.isFinite(video.duration))return;const t=self.progress*Math.max(0,video.duration-.1);if(Math.abs(t-last)>.15){last=t;video.currentTime=t;}}});return()=>{root.classList.remove('motion');};});
addEventListener('resize',()=>{if(draw)draw();},{passive:true});
})();
