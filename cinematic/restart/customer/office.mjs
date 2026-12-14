// V73.3: customer-only application navigation. No session or data passed to the public 3D engine.
export const APPS=Object.freeze(['home','projects','files']);
export function availableApps({workspace=false,files=false}={}){
 return APPS.filter(app=>app==='home'||app==='projects'&&workspace===true||app==='files'&&files===true);
}
export function selectApp(requested,capabilities){
 return availableApps(capabilities).includes(requested)?requested:'home';
}
export function attachOffice({getSession,getCapabilities}){
 const $=id=>document.getElementById(id);
 let current='home';
 const render=(requested='home',focus=false)=>{
  const authenticated=Boolean(getSession());
  const caps=authenticated?getCapabilities():{};
  const allowed=availableApps(caps);
  current=selectApp(requested,caps);
  $('office').hidden=!authenticated;
  for(const button of $('office').querySelectorAll('[data-office-app]')){
   const app=button.dataset.officeApp;
   button.disabled=!authenticated||!allowed.includes(app);
   button.setAttribute('aria-pressed',String(authenticated&&app===current));
  }
  $('office-home').hidden=!authenticated||current!=='home';
  for(const [id,app] of [['office-projects','projects'],['office-files','files']]){
   $(id).hidden=!authenticated||app!==current;
  }
  $('office-screen').textContent=authenticated?({home:'Unternehmensübersicht',projects:'Projekte & Aufgaben',files:'Dateimanager'})[current]:'Gesperrt';
  if(authenticated&&focus)$(({home:'office-home-title',projects:'office-projects-title',files:'office-files-title'})[current]).focus();
  return current;
 };
 for(const button of $('office').querySelectorAll('[data-office-app]')){
  button.addEventListener('click',()=>render(button.dataset.officeApp,true));
 }
 return {show:()=>render('home'),clear:()=>render('home'),refresh:()=>render(current)};
}
