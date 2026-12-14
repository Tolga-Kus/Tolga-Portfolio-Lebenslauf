// V89: server-only authenticator. No raw bearer or refresh token is persisted.
import {accountConfig,makeInviteCheck,makeAccountReader} from '../visitor-ai/customer-account.mjs';
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function makeWorkerAuthenticator({env=process.env,upstream=fetch,now=Date.now}={}){
 const config=accountConfig(env);
 const invite=makeInviteCheck({env,upstream,now});
 const read=makeAccountReader({env,upstream});
 return async header=>{
  if(!config||env.CUSTOMER_WORKER_LOCAL_ENABLED!=='true'||typeof header!=='string'||header.length>8192||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(header))return null;
  try{
   // Unverified claims are used only for early rejection. The same bearer must then
   // pass the pinned Supabase Auth user endpoint and membership RLS query.
   const claims=JSON.parse(Buffer.from(header.split('.')[1],'base64url').toString('utf8'));
   const audience=claims.aud==='authenticated'||Array.isArray(claims.aud)&&claims.aud.includes('authenticated');
   if(claims.iss!==config.url+'/auth/v1'||!audience||claims.role!=='authenticated'||claims.is_anonymous!==false||!uuid.test(claims.sub||'')||!uuid.test(claims.session_id||'')||!Number.isSafeInteger(claims.exp)||!Number.isSafeInteger(claims.exp*1000)||claims.exp*1000<=now())return null;
   if(!await invite())return null;
   const verified=await read(header);
   if(verified.status!==200||verified.body?.userId!==claims.sub||!verified.body.memberships?.length||claims.exp*1000<=now())return null;
   // Storage registration and worker transitions independently require this live
   // session and active membership in the database, not JWT role metadata.
   return {userId:claims.sub,sessionId:claims.session_id,expiresAt:claims.exp*1000};
  }catch{return null}
 };
}
