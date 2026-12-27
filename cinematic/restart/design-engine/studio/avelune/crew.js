"use strict";
(() => {
  // Original local illustration, adopting the user's existing 20 role names and four-role mobile wave motif.
  // These pointers are CSS decoration, never agents or executed clicks.
  const names=["Jarvis","Trend","Audience","Keyword","Post","Video","Grafik","Voiceover","Editor","Freigabe","Scheduler","Community","Newsletter","Sequenzen","Leads","Booking","SEO","Page Update","Analytics","Revenue"];
  const $=id=>document.getElementById(id);
  const orbit=$("crewOrbit"),mobile=$("crewMobile"),list=$("crewMobileList"),controls=$("crewControls"),toggle=$("crewToggle"),next=$("crewNext"),wave=$("crewWave"),number=$("crewMobileNumber");
  if(!orbit||!mobile||!list||!controls||!window.matchMedia)return;
  const reduced=matchMedia("(prefers-reduced-motion: reduce)"),fine=matchMedia("(pointer: fine)"),wide=matchMedia("(min-width: 900px)");
  let timer=null,paused=false,index=0,mode="off";
  function node(name,i,extra=""){const el=document.createElement("span");el.className="crew-pointer "+extra;el.dataset.role=name;el.dataset.index=String(i);const arrow=document.createElement("span"),text=document.createElement("span");arrow.className="crew-arrow";text.className="crew-tag";text.textContent=name;el.append(arrow,text);return el;}
  orbit.replaceChildren(...names.map((name,i)=>node(name,i)));
  function stop(){if(timer!==null){clearTimeout(timer);timer=null;}}
  function schedule(){stop();if(mode==="mobile"&&!paused&&index<4)timer=setTimeout(()=>{index++;renderWave();schedule()},2300);}
  function renderWave(){list.replaceChildren(...names.slice(index*4,index*4+4).map((name,i)=>node(name,index*4+i,"crew-wave-item")));number.textContent=(index+1)+" / 5";wave.textContent="Rollen "+(index*4+1)+"–"+(index*4+4)+" von 20";next.textContent=index===4?"Erste Rollen":"Nächste Rollen";}
  function renderPause(){orbit.classList.toggle("crew-paused",paused);mobile.classList.toggle("crew-paused",paused);toggle.setAttribute("aria-pressed",String(paused));toggle.textContent=paused?"Rollen fortsetzen":"Rollen pausieren";if(paused)stop();else schedule();}
  function configure(){stop();index=0;mode=reduced.matches?"off":fine.matches&&wide.matches?"desktop":"mobile";
    orbit.hidden=mode!=="desktop";mobile.hidden=mode!=="mobile";controls.hidden=mode==="off";next.hidden=mode!=="mobile";wave.textContent=mode==="desktop"?"20 Designrollen":"";orbit.classList.toggle("crew-desktop",mode==="desktop");orbit.classList.remove("crew-focus-booking","crew-focus-page");if(mode==="mobile")renderWave();renderPause();}
  toggle.addEventListener("click",()=>{paused=!paused;renderPause();});
  next.addEventListener("click",()=>{if(mode!=="mobile")return;index=(index+1)%5;renderWave();schedule();});
  const focusMap=[["a[href='beratung.html']","crew-focus-booking"],["a[href='leistungen.html']","crew-focus-page"]];
  focusMap.forEach(([selector,cls])=>document.querySelectorAll(".hero "+selector).forEach(a=>{
    const add=()=>{if(mode==="desktop"&&!paused){orbit.classList.remove("crew-focus-booking","crew-focus-page");orbit.classList.add(cls);}};
    const remove=()=>orbit.classList.remove(cls);a.addEventListener("pointerenter",add);a.addEventListener("pointerleave",remove);a.addEventListener("focus",add);a.addEventListener("blur",remove);
  }));
  [reduced,fine,wide].forEach(m=>m.addEventListener?.("change",configure));window.addEventListener("pagehide",stop);configure();
})();
