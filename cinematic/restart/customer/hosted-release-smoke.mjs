// Read-only deployed release acceptance. Never sends OTPs, creates orders or uses secrets.
// The native feature is deliberately disabled in this release.
import assert from 'node:assert/strict';
const site='https://maschine-os-portfolio-preview.onrender.com',gateway='https://maschine-os-jarvis-api.onrender.com';
const expectedProject='https://nflwfylmyhyxsdozkkwy.supabase.co';
let passed=0;
function check(v,label){assert.ok(v,label);passed++;console.log('PASS '+label)}
async function get(url,options={}){
 return fetch(url,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(65000)});
}
try{
 const page=await get(site+'/customer/');
 check(page.status===200&&(page.headers.get('content-type')||'').includes('text/html'),'Published customer portal HTTP');
 const html=await page.text();
 check(html.includes('account.mjs')&&html.includes('dashboard'),'Published customer login shell');
 const account=await get(site+'/customer/account.mjs');
 check(account.ok&&(await account.text()).includes('native-jarvis-ui.mjs'),'Published customer UI is V96 or newer');
 const module=await get(site+'/customer/native-jarvis-ui.mjs');
 check(module.ok&&(await module.text()).includes('mountNativeOrder'),'Native order UI module is actually published');
 const health=await get(gateway+'/health');
 check(health.status===200,'Deployed API health reachable');
 const h=await health.json();
 check(h.access==='invite_only'&&h.available===false,'Public model stays disabled');
 const config=await get(gateway+'/account/config',{headers:{Origin:site}});
 check(config.status===200,'Deployed customer config reachable');
 const c=await config.json();
 check(c.url===expectedProject&&c.available===true,'Dedicated customer project only');
 check(c.nativeJarvis===false&&c.localWorker===false&&c.agentQueue===false&&c.model===false,'Unqualified actions remain disabled');
 const foreign=await get(gateway+'/account/config',{headers:{Origin:'https://foreign.invalid'}});
 check(foreign.status===403,'Foreign origin rejected');
 const noSession=await get(gateway+'/account/me',{headers:{Origin:site}});
 check([401,403].includes(noSession.status),'Unauthenticated account denied');
 console.log('HOSTED HTTP PASS: '+passed+' checks. No login, write or native execution.');
}catch(e){console.error('HOSTED HTTP FAIL: '+(e instanceof assert.AssertionError?e.message:'Network, timeout, invalid response or unreachable deployment'));process.exitCode=1}
