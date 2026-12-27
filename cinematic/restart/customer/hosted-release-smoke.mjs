// Read-only deployed release acceptance. Never sends OTPs, creates orders or uses secrets.
// The native feature is deliberately disabled in this release.
import assert from 'node:assert/strict';
import {waitForHostedRelease} from './hosted-release-waiter.mjs';
import {readHostedReleasePair,readStaticReleaseVersion} from './hosted-release-pair.mjs';
const site='https://maschine-os-portfolio-preview.onrender.com',gateway='https://maschine-os-jarvis-api.onrender.com';
const expectedProject='https://nflwfylmyhyxsdozkkwy.supabase.co';
let passed=0;
function check(v,label){assert.ok(v,label);passed++;console.log('PASS '+label)}
async function get(url,options={}){
 return fetch(url,{...options,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(65000)});
}
try{
 const expected=process.env.EXPECTED_RELEASE_COMMIT;
 const read=(url,ms)=>fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(ms)});
 const h=await waitForHostedRelease(ms=>readHostedReleasePair(limit=>read(site+'/version.json',limit),limit=>read(gateway+'/health',limit),expected,ms),expected);
 check(h.commit===expected,'Exact deployed gateway release '+expected);
 check(h.access==='invite_only'&&h.available===false,'Public model stays disabled');
 check(h.staticCommit===expected,'Exact deployed static release '+expected);
 const page=await get(site+'/customer/');
 check(page.status===200&&(page.headers.get('content-type')||'').includes('text/html'),'Published customer portal HTTP');
 const html=await page.text();
 check(html.includes('account.mjs')&&html.includes('dashboard'),'Published customer login shell');
 const account=await get(site+'/customer/account.mjs');
 check(account.ok&&(await account.text()).includes('native-jarvis-ui.mjs'),'Published customer UI is V96 or newer');
 const module=await get(site+'/customer/native-jarvis-ui.mjs');
 check(module.ok&&(await module.text()).includes('mountNativeOrder'),'Native order UI module is actually published');
 const config=await get(gateway+'/account/config',{headers:{Origin:site}});
 check(config.status===200,'Deployed customer config reachable');
 const c=await config.json();
 check(c.url===expectedProject&&c.available===true,'Dedicated customer project only');
 check(c.nativeJarvis===false&&c.localWorker===false&&c.agentQueue===false&&c.model===false,'Unqualified actions remain disabled');
 const foreign=await get(gateway+'/account/config',{headers:{Origin:'https://foreign.invalid'}});
 check(foreign.status===403,'Foreign origin rejected');
 const noSession=await get(gateway+'/account/me',{headers:{Origin:site}});
 check([401,403].includes(noSession.status),'Unauthenticated account denied');
 const [health,staticVersion]=await Promise.all([get(gateway+'/health'),get(site+'/version.json')]);
 check(health.status===200,'Deployed API health reachable');
 const finalHealth=await health.json();
 check(finalHealth.commit===expected&&finalHealth.access==='invite_only'&&finalHealth.available===false,'Exact release and invite-only guard unchanged during acceptance');
 const finalStatic=await readStaticReleaseVersion(staticVersion);
 check(finalStatic?.commit===expected,'Exact static release unchanged during acceptance');
 console.log('HOSTED HTTP PASS: '+passed+' checks. No login, write or native execution.');
}catch(e){console.error('HOSTED HTTP FAIL: '+(e instanceof assert.AssertionError?e.message:(e instanceof Error&&e.message.startsWith('Exact deployed release identity not available within')?e.message:'Network, timeout, invalid response or unreachable deployment')));process.exitCode=1}
