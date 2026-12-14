// Real Chromium, entirely mocked network. Never contacts a deployed service.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const origin='https://maschine-os-portfolio-preview.onrender.com',gateway='https://maschine-os-jarvis-api.onrender.com',provider='https://nflwfylmyhyxsdozkkwy.supabase.co';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333';
const browser=await chromium.launch({headless:true});
const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});
const page=await context.newPage();page.setDefaultTimeout(10000);
const errors=[],unexpected=[];let limited=false, sent=0, enabled=false,revoked=false,logout=0,holdMe=false,releaseMe,meSeen;
page.on('pageerror',e=>errors.push(e.message));
const headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer'};
await context.route('**/*',async route=>{
 const req=route.request(),u=new URL(req.url()),p=u.pathname,m=req.method();
 const json=(data,status=200)=>route.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(data)});
 if(m==='OPTIONS')return route.fulfill({status:204,headers});
 if(u.origin===origin&&m==='GET'&&/^\/customer\/(?:index\.html|[a-z-]+\.mjs|office\.css)?$/.test(p)){
  const name=p.split('/').at(-1)||'index.html';
  return route.fulfill({contentType:name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'text/javascript',body:await readFile(new URL('./'+name,import.meta.url))});
 }
 if(u.origin===gateway){
  if(p==='/account/config')return enabled?json({available:true,url:provider,key:'sb_publishable_fake_browser_fixture',workspace:true,files:true,comms:true,model:false}):json({available:false},503);
  if(p==='/account/me'){
   if(holdMe){meSeen();await new Promise(r=>{releaseMe=r})}
   return revoked?json({error:'revoked'},403):json({userId:id,memberships:[{tenantId:a,role:'owner'},{tenantId:b,role:'member'}]});
  }
 }
 if(u.origin===provider){
  if(p==='/auth/v1/otp'){sent++;if(limited)return json({error:'not forwarded'},429);assert.equal(req.postDataJSON().create_user,false);return json({})}
  if(p==='/auth/v1/verify'){
   const body=req.postDataJSON();
   if(body.token_hash)assert.deepEqual(body,{token_hash:'c'.repeat(56),type:'email'});
   return json({access_token:'synthetic-browser-only-token',expires_in:3600,user:{id,email:'pilot@example.invalid',email_confirmed_at:'2026-01-01',is_anonymous:false}});
  }
  if(p==='/auth/v1/logout'){logout++;return json({})}
  const tenant=u.searchParams.get('tenant_id')?.slice(3);
  assert.ok([a,b].includes(tenant));assert.equal(req.headers().authorization,'Bearer synthetic-browser-only-token');
  const label=tenant===a?'A':'B';
  if(p==='/rest/v1/customer_workspace_items'&&m==='GET')return json([{id,tenant_id:tenant,kind:'task',title:'Aufgabe '+label,status:'open'}]);
  if(p==='/rest/v1/customer_file_nodes'&&m==='GET')return json([{id,tenant_id:tenant,parent_id:null,kind:'document',name:'Datei-'+label+'.txt',body:'Testtext '+label}]);
  if(p==='/rest/v1/customer_comms_records'&&m==='GET')return json([{id,tenant_id:tenant,kind:'request',title:'Anfrage '+label,recipient:null,day:null,details:'Test'}]);
 }
 unexpected.push(m+' '+u.origin+p);return route.abort();
});
async function login(){
 await page.locator('#email').fill('pilot@example.invalid');await page.locator('#send').click();
 await page.locator('#code').fill('123456');await page.locator('#confirm').click();
}
const go=app=>page.locator('[data-office-app="'+app+'"]').click();
const text=async(sel,value)=>{await page.locator(sel).getByText(value,{exact:false}).first().waitFor({state:'visible'})};
try{
 await page.goto(origin+'/customer/');await text('#status','noch nicht freigeschaltet');assert.equal(await page.locator('#send').isDisabled(),true);
 enabled=true;await page.locator('#retry').click();await text('#status','Bereit für bereits eingeladene Unternehmen');
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 limited=true;await page.locator('#email').fill('pilot@example.invalid');await page.locator('#send').click();
 await text('#status','Versandlimit');limited=false;
 await page.locator('#existing').click();
 await page.locator('#code').fill('https://unrelated.invalid/auth/v1/verify?token=wrong');
 await page.locator('#confirm').click();await text('#status','vollständigen Anmeldelink');
 assert.equal(await page.locator('#code').inputValue(),'');
 await page.locator('#code').fill(provider+'/auth/v1/verify?type=magiclink&token='+'c'.repeat(56)+'&redirect_to=https://unrelated.invalid/');
 await page.locator('#confirm').click();assert.equal(sent,1);await page.locator('#dashboard').waitFor({state:'visible'});
 await go('projects');await text('#ws-list','Aufgabe A');
 await go('files');await text('#fm-list','Datei-A.txt');
 await go('comms');await text('#cm-list','Anfrage A');
 await go('jarvis');await page.locator('#jv-run').click();await text('#jv-output','Aufgabe A');
 assert.equal(await page.locator('#ai-panel').isVisible(),false);assert.equal(await page.locator('#co-panel').isVisible(),false);
 await page.locator('#tenant').selectOption(b);await go('projects');await text('#ws-list','Aufgabe B');assert.ok(!(await page.locator('#ws-list').textContent()).includes('Aufgabe A'));
 await go('files');await text('#fm-list','Datei-B.txt');await go('comms');await text('#cm-list','Anfrage B');
 await page.locator('#logout').click();await page.locator('#dashboard').waitFor({state:'hidden'});assert.equal(await page.locator('#ws-list').textContent(),'');assert.equal(await page.locator('#fm-list').textContent(),'');assert.equal(await page.locator('#cm-list').textContent(),'');assert.equal(await page.locator('#jv-output').textContent(),'');
 await text('#status','Abgemeldet');assert.equal(logout,1);
 await login();await page.locator('#dashboard').waitFor({state:'visible'});
 revoked=true;await page.locator('#check').click();await page.locator('#dashboard').waitFor({state:'hidden'});await text('#status','Unternehmenszugang nicht mehr bestätigt');
 await page.waitForFunction(()=>!document.getElementById('send').disabled);
 assert.equal(logout,2);
 revoked=false;holdMe=true;const observed=new Promise(r=>{meSeen=r});await login();await observed;
 // Simulate page lifecycle invalidation while membership check is pending.
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));releaseMe();holdMe=false;
 await page.waitForFunction(()=>!document.getElementById('send').disabled);
 assert.equal(await page.locator('#dashboard').isVisible(),false);
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 await login();await page.locator('#dashboard').waitFor({state:'visible'});
 const leaving=page.waitForResponse(r=>r.url()===provider+'/auth/v1/logout?scope=local'&&r.request().method()==='POST');
 await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
 await leaving;
 assert.equal(await page.locator('#dashboard').isVisible(),false);
 assert.equal(await page.locator('#tenant').textContent(),'');
 assert.equal(logout,4);
 assert.deepEqual(errors,[]);assert.deepEqual(unexpected,[]);
 console.log('BROWSER PILOT PASS: disabled portal, login, three modules, local Jarvis, tenant switch, logout, revoked membership, stale login, no persisted tokens; mock network only.');
}finally{await browser.close()}
