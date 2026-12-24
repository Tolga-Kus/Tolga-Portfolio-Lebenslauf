// Universe background of the universe template: original raw-WebGL scene (no library), parameterised by the
// JSON block #universe-scene (palette, density, speed, planet scale, seed). Space, two star layers, a lit planet
// with procedural bands and atmosphere, a tilted ring that passes behind and in front, drifting accent dust.
// The CSS poster underneath is the static fallback (reduced motion, data saver, weak device, no WebGL).
import { universeMode, frameBudget } from './mode.mjs';

const root = document.documentElement;
const canvas = document.getElementById('universe-canvas');
const sceneEl = document.getElementById('universe-scene');

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision mediump float;
uniform vec2 uRes;uniform float uTime,uScale,uDensity,uSeed,uStars;uniform vec2 uCenter;
uniform vec3 uSpace,uPlanet,uLight,uRing,uDust;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7))+uSeed)*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
float stars(vec2 p,float k,float t){vec2 g=floor(p*k),f=fract(p*k)-.5;float r=h(g);
 if(r>uDensity*.22)return 0.;vec2 o=vec2(h(g+3.1),h(g+7.7))-.5;float d=length(f-o*.7);
 return smoothstep(.08,0.,d)*(.55+.45*sin(t*1.7+r*40.));}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime;
 vec3 col=uSpace+uDust*.05*exp(-length(p-uCenter)*2.2);
 col+=vec3(stars(p+vec2(t*.002,0.),40.,t));
 if(uStars>1.5)col+=.6*vec3(stars(p+vec2(t*.004,0.),90.,t*1.3));
 vec2 d=p-uCenter;float r=uScale;float l=length(d);
 float ca=cos(-.38),sa=sin(-.38);vec2 rd=vec2(d.x*ca-d.y*sa,(d.x*sa+d.y*ca)/.26);float rr=length(rd)/r;
 float ring=smoothstep(1.32,1.38,rr)*smoothstep(2.15,2.0,rr)*(.45+.3*sin(rr*70.)+.25*n(vec2(rr*30.,0.)));
 bool behind=rd.y>0.;
 col+=uLight*exp(-max(l-r,0.)*20.)*.42;
 if(behind)col=mix(col,uRing,ring*.4);
 if(l<r){float z=sqrt(r*r-l*l)/r;vec3 nn=normalize(vec3(d/r,z));
  float u=atan(nn.x,nn.z)+t*.04;float b=fbm(vec2(u*2.2,nn.y*7.)+uSeed*.01);
  vec3 base=mix(uPlanet*.35,uPlanet*1.35,b);float lam=max(dot(nn,normalize(vec3(-.55,.45,.7))),0.);
  vec3 pc=base*(.08+.95*lam)+uLight*pow(1.-z,3.)*.9;col=mix(col,pc,smoothstep(r,r-.004,l));}
 if(!behind)col=mix(col,uRing,ring*.6);
 vec2 q=p*7.+vec2(t*.05,t*.02);vec2 g=floor(q);float s=h(g+11.);
 if(s<uDensity*.18){vec2 o=vec2(h(g+1.3),h(g+5.9));col+=uDust*smoothstep(.06,0.,length(fract(q)-o))*.9;}
 col*=1.-.35*smoothstep(.5,1.25,length(p));
 gl_FragColor=vec4(col,1.);}`;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s) || 'shader');
  return s;
}

function start(cfg, base) {
  // Optional per-page caps (platform skin pages run the background at a calmer budget than the homepage template).
  const budget = { ...base, fps: Math.min(base.fps, cfg.maxFps || base.fps), dpr: Math.min(base.dpr, cfg.maxDpr || base.dpr) };
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return false;
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error('link');
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (name) => gl.getUniformLocation(prog, name);
  const pal = cfg.palette;
  for (const [name, hex] of [['uSpace', pal.space], ['uPlanet', pal.planet], ['uLight', pal.light], ['uRing', pal.ring], ['uDust', pal.dust]]) gl.uniform3fv(u(name), rgb(hex));
  gl.uniform1f(u('uDensity'), cfg.density);
  gl.uniform1f(u('uSeed'), cfg.seed);
  gl.uniform1f(u('uStars'), budget.starLayers);
  let w = 0, hgt = 0, last = 0, raf = 0;
  function resize() {
    w = Math.round(innerWidth * budget.dpr); hgt = Math.round(innerHeight * budget.dpr);
    canvas.width = w; canvas.height = hgt; gl.viewport(0, 0, w, hgt);
    gl.uniform2f(u('uRes'), w, hgt);
    const wide = innerWidth / innerHeight > 1.05;
    gl.uniform2f(u('uCenter'), wide ? 0.5 * (innerWidth / innerHeight) * 0.5 : 0.1, wide ? 0.04 : 0.17);
    gl.uniform1f(u('uScale'), cfg.planetScale * (wide ? 1 : 0.85));
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / budget.fps - 2) return;
    last = now;
    gl.uniform1f(u('uTime'), (now / 1000) * cfg.speed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (root.dataset.universe !== 'live') root.dataset.universe = 'live';
  }
  resize();
  addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(raf);
    if (!document.hidden) raf = requestAnimationFrame(frame);
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(raf); root.dataset.universe = 'poster'; });
  raf = requestAnimationFrame(frame);
  return true;
}

try {
  const cfg = JSON.parse(sceneEl?.textContent || 'null');
  if (!cfg || !canvas) throw Error('scene config missing');
  const params = new URLSearchParams(location.search);
  const mode = universeMode({
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: navigator.connection?.saveData === true,
    cores: navigator.hardwareConcurrency || 4,
    memory: navigator.deviceMemory || 4,
    webgl: 'WebGLRenderingContext' in window,
    forcedStatic: params.has('static'),
    width: innerWidth,
  });
  root.dataset.universeMode = mode;
  if (mode !== 'static' && !start(cfg, frameBudget(mode, devicePixelRatio))) root.dataset.universeMode = 'static';
} catch (error) {
  root.dataset.universe = 'poster';
  root.dataset.universeError = String(error?.message || error).slice(0, 80);
}
