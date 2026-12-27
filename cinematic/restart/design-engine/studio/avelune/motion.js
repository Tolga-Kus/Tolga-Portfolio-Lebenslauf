"use strict";
(() => {
  // Decorative cues describe the user's actual interaction, never autonomous agent activity.
  if (!window.matchMedia) return;
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const fine=window.matchMedia("(hover: hover) and (pointer: fine)");
  const body=document.body,legend=document.createElement("div"),label=document.createElement("span"),roleCue=document.createElement("div"),tapCue=document.createElement("div");
  legend.className="motion-legend";legend.setAttribute("aria-hidden","true");legend.textContent="Interaktionshinweise · rein visuell";
  label.className="motion-state";label.textContent="Orientieren";legend.append(label);document.querySelector("header").after(legend);
  roleCue.className="role-cue";roleCue.setAttribute("aria-hidden","true");tapCue.className="tap-cue";tapCue.setAttribute("aria-hidden","true");body.append(roleCue,tapCue);
  let observer=null,timer=null,glow=null,enabled=false;
  const selector="a[href],button:not(:disabled),summary,input:not(:disabled),select:not(:disabled)";
  const navTarget=el=>el.matches("nav a,a.mark,a[href$='.html'],a[href*='.html?']");
  function roleFor(el){if(navTarget(el))return "Navigation";if(el.matches("#calculate,#approve,#export,#confirmBooking,#resetCalc"))return "Prüfung";return "Auswahl";}
  function interactionState(el){
    const id=el.id;
    if(id==="confirmBooking")return document.getElementById("confirmation")?.hidden?"Auswahl unvollständig":"Testreservierung simuliert";
    if(id==="calculate")return document.getElementById("metrics")?.hidden?"Annahmen prüfen":"Szenario berechnet";
    if(id==="approve")return document.getElementById("export")?.disabled?"Prüfung offen":"Lokal geprüft";
    if(id==="export")return document.getElementById("export")?.disabled?"Download gesperrt":"Download angefordert";
    if(id==="resetCalc")return "Annahmen zurückgesetzt";
    if(el.matches("[data-filter]"))return "Leistungen gefiltert";
    if(el.matches("[data-service]"))return "Leistung ausgewählt";
    if(el.matches("[data-goal]"))return "Beratungsziel ausgewählt";
    if(el.matches("[data-day]"))return "Beispieltag gewählt";
    if(el.matches("[data-slot]"))return "Beispielzeit gewählt";
    if(el.matches("summary"))return "Leistungsdetails";
    return navTarget(el)?"Seitenwechsel":"Auswahl geändert";
  }
  function hide(){roleCue.classList.remove("is-visible");tapCue.classList.remove("active");glow?.classList.remove("glow-target");glow=null;if(timer)clearTimeout(timer);timer=null;}
  function configure(){
    enabled=!reduced.matches;
    body.classList.toggle("motion-enabled",enabled);legend.hidden=!enabled;
    hide();observer?.disconnect();observer=null;
    document.querySelectorAll(".entering").forEach(el=>el.classList.remove("entering"));
    if(!enabled)return;
    const revealSelector=".marquee,.section,.card,.panel";document.querySelectorAll("[data-reveal]").forEach(el=>el.removeAttribute("data-reveal"));document.querySelectorAll(revealSelector).forEach(el=>{if(!el.parentElement?.closest(revealSelector))el.setAttribute("data-reveal","")});
    if("IntersectionObserver" in window){
      observer=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting&&!entry.target.hidden){entry.target.classList.add("entering");observer.unobserve(entry.target);}}},{threshold:.17});
      document.querySelectorAll("[data-reveal]").forEach(el=>observer.observe(el));
    }
  }
  function targetOf(e){return e.target instanceof Element?e.target.closest(selector):null;}
  document.addEventListener("pointermove",e=>{
    if(!enabled||!fine.matches||e.pointerType==="touch")return;
    const target=targetOf(e);
    if(!target){roleCue.classList.remove("is-visible");return;}
    roleCue.dataset.role=roleFor(target);roleCue.style.left=e.clientX+"px";roleCue.style.top=e.clientY+"px";
    roleCue.classList.toggle("edge",e.clientX>innerWidth-165);roleCue.classList.add("is-visible");
  });
  document.addEventListener("animationend",e=>{if(e.animationName==="cinematic-reveal"&&e.target instanceof Element)e.target.classList.remove("entering")});
  document.addEventListener("pointerleave",()=>roleCue.classList.remove("is-visible"));
  document.addEventListener("pointerdown",e=>{
    if(!enabled)return;const el=targetOf(e);if(!el)return;
    tapCue.style.left=e.clientX+"px";tapCue.style.top=e.clientY+"px";tapCue.classList.remove("active");void tapCue.offsetWidth;tapCue.classList.add("active");
    glow?.classList.remove("glow-target");glow=el;glow.classList.add("glow-target");if(timer)clearTimeout(timer);timer=setTimeout(()=>{tapCue.classList.remove("active");glow?.classList.remove("glow-target");glow=null;},560);
  });
  document.addEventListener("click",e=>{if(!enabled)return;const el=targetOf(e);if(el)queueMicrotask(()=>{if(enabled)label.textContent=interactionState(el);});});
  document.addEventListener("input",e=>{if(enabled&&e.target.matches("input"))label.textContent="Annahmen geändert";});
  document.addEventListener("focusin",()=>roleCue.classList.remove("is-visible"));
  document.addEventListener("scroll",()=>roleCue.classList.remove("is-visible"),{passive:true});
  reduced.addEventListener?.("change",configure);fine.addEventListener?.("change",hide);configure();
})();
