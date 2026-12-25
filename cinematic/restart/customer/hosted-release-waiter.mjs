// Read-only bounded deployed release identity check; never retries account gates.
export async function waitForHostedRelease(getHealth,expected,{timeoutMs=240000,pollMs=5000,requestMs=15000,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
 if(typeof expected!=='string'||!(/^[a-f0-9]{40}$/).test(expected))throw Error('Exact expected release SHA required.');
 if(![timeoutMs,pollMs,requestMs].every(x=>Number.isSafeInteger(x)&&x>0))throw Error('Invalid release wait bounds.');
 const deadline=now()+timeoutMs;
 let attempts=0;
 // Even an injected non-advancing clock cannot cause an unbounded retry loop.
 const maxAttempts=Math.ceil(timeoutMs/pollMs)+1;
 while(now()<deadline&&attempts<maxAttempts){
  attempts++;
  const remaining=deadline-now();
  try{
   const response=await getHealth(Math.min(remaining,requestMs));
   if(response.status===200){
    const value=await response.json();
    // Exact match only. The caller must enforce every health/auth flag.
    if(value?.commit===expected&&now()<=deadline)return value;
   }
  }catch{/* health may be unavailable while a release is coming up */}
  const pause=Math.min(deadline-now(),pollMs);
  if(pause>0)await sleep(pause);
 }
 throw Error('Exact deployed release identity not available within the bounded '+Math.round(timeoutMs/1000)+'s release window: '+expected);
}
