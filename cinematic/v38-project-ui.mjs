// Project-specific four-step simulations share the main scene; no external actions.
export function setupProjectDemos(){
 const states=new Map();
 document.querySelectorAll('.project[data-project]').forEach(section=>{
  const buttons=[...section.querySelectorAll('[data-demo-step]')],panels=[...section.querySelectorAll('[data-demo-panel]')],id=section.dataset.project;
  const set=n=>{states.set(id,n);buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));panels.forEach((p,i)=>{p.hidden=i!==n});section.dataset.activeStep=String(n)};
  buttons.forEach((b,i)=>b.addEventListener('click',()=>set(i)));set(0);
 });
 return states;
}
