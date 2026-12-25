// Static and gateway identity must describe the same expected deployed release.
export async function readStaticReleaseVersion(response){
 if(response?.status!==200||!/^application\/json(?:\s*;|$)/i.test(response.headers?.get?.('content-type')||''))return null;
 const data=await response.json();
 if(!data||typeof data!=='object'||Array.isArray(data)||Object.keys(data).length!==1||!Object.hasOwn(data,'commit'))return null;
 return data;
}
// The caller supplies one shared bounded attempt duration to both requests;
// this helper never starts its own retries. No account or provider call.
export async function readHostedReleasePair(getStatic,getGateway,expected,requestMs){
 if(typeof expected!=='string'||!(/^[a-f0-9]{40}$/).test(expected)||!Number.isSafeInteger(requestMs)||requestMs<=0)throw Error('Exact release SHA and positive request bound required.');
 const read=async(get,staticHost=false)=>{
  try{
   const response=await get(requestMs);
   if(staticHost)return await readStaticReleaseVersion(response);
   if(response.status!==200)return null;
   const data=await response.json();
   if(!data||typeof data!=='object'||Array.isArray(data))return null;
   return data;
  }catch{return null;}
 };
 const [staticVersion,gatewayHealth]=await Promise.all([read(getStatic,true),read(getGateway)]);
 const sha=value=>typeof value==='string'&&/^[a-f0-9]{40}$/.test(value)?value:null;
 const unavailable={status:503,json:async()=>null,observedGateway:sha(gatewayHealth?.commit),observedStatic:sha(staticVersion?.commit)};
 if(gatewayHealth?.commit!==expected)return unavailable;
 // Do not wait/retry away a security violation on the exact gateway release,
 // even if the static artifact has not yet caught up. The caller must enforce
 // these flags and staticCommit before any account acceptance checks.
 if(gatewayHealth.access!=='invite_only'||gatewayHealth.available!==false)
  return {status:200,json:async()=>({...gatewayHealth,staticCommit:staticVersion?.commit??null})};
 if(staticVersion?.commit!==expected)return unavailable;
 return {status:200,json:async()=>({...gatewayHealth,staticCommit:staticVersion.commit})};
}
