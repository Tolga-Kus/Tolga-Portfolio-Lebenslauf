// Read-only bounded deployed release identity check; never retries account gates.
export async function waitForHostedRelease(getHealth,expected,{timeoutMs=240000,pollMs=5000,requestMs=15000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof expected!=='string'||!(/^[a-f0-9]{40}$/).test(expected))throw Error('Exact expected release SHA required.');
 if(![timeoutMs,pollMs,requestMs].every(x=>Number.isSafeInteger(x)&&x>0))throw Error('Invalid release wait bounds.');
 const deadline=now()+timeoutMs;
 let attempts=0,observedGateway=null,observedStatic=null;
 const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value)?value:null;
 // Even an injected non-advancing clock cannot cause an unbounded retry loop.
 const maxAttempts=Math.ceil(timeoutMs/pollMs)+1;
 while(now()<deadline&&attempts<maxAttempts){
  attempts++;
  const remaining=deadline-now();
  try{
   const response=await getHealth(Math.min(remaining,requestMs));
   // Only accept bounded SHA diagnostics; never print arbitrary responses.
   observedGateway=sha(response.observedGateway);
   observedStatic=sha(response.observedStatic);
   if(response.status===200){
    const value=await response.json();
    observedGateway=sha(value?.commit);
    observedStatic=sha(value?.staticCommit);
    // Exact match only. The caller must enforce every health/auth flag.
    if(value?.commit===expected&&now()<=deadline)return value;
   }
  }catch{/* health may be unavailable while a release is coming up */observedGateway=null;observedStatic=null;}
  const pause=Math.min(deadline-now(),pollMs);
  if(pause>0)await sleep(pause);
 }
 throw Error('Exact deployed release identity not available within the bounded '+Math.round(timeoutMs/1000)+'s release window: '+expected+' (last attempt: gateway='+(observedGateway??'unknown')+' static='+(observedStatic??'unknown')+')');
}
