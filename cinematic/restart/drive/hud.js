import projects from './mos-projects.js';
const start=document.querySelector('#drive-start'),controls=document.querySelector('#drive-controls'),select=document.querySelector('#drive-select'),status=document.querySelector('#drive-status'),detail=document.querySelector('#drive-project'),jump=document.querySelector('#drive-jump');
const root=document.documentElement;
for(const [i,p] of projects.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=String(i+1).padStart(2,'0')+' / '+p.name;select.append(o)}
function show(){detail.href='../portfolio.html#universe-'+projects[+select.value].id}
select.onchange=show;show();
function refresh(){
 if(root.dataset.driveReady==='true'){start.disabled=false;if(root.dataset.driveStarted!=='true')status.textContent='Bereit. Starte die Fahrt oder klicke auf das Startfeld.'}
 if(root.dataset.driveStarted==='true'){start.hidden=true;controls.hidden=false;status.textContent='Fahre frei durch die zehn Projektstationen.';clearInterval(timer)}
}
const timer=setInterval(refresh,200);
start.onclick=()=>{const world=window.application?.world;if(world&&root.dataset.driveReady==='true'&&!world.physics){world.startingScreen.area.trigger('interact');refresh()}};
jump.onclick=()=>{
 const world=window.application?.world,station=world?.sections?.projects?.items[+select.value],body=world?.physics?.car?.chassis?.body;
 if(!station||!body)return;
 body.position.set(station.x,station.y-1,2.2);body.velocity.set(0,0,0);body.angularVelocity.set(0,0,0);body.quaternion.set(0,0,0,1);body.wakeUp();
 root.dataset.driveStation=String(+select.value+1);status.textContent=projects[+select.value].name;
};
setTimeout(()=>{if(root.dataset.driveReady!=='true')status.textContent='Die 3D-Welt benötigt länger. Alternativ: Galerie oder Portfolio.'},30000);
