// V106: actual HTTPS Core channel qualification, independent of the customer gateway.
// Default: verify deployed disabled endpoint. --signed: explicit synthetic signed pilot,
// no database or provider calls, no credentials logged, no automatic retry.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {makeNativeJarvisClient} from './jarvis-native-client.mjs';
const ref='auhccyenplvtcxxjicjg',url='https://'+ref+'.supabase.co/functions/v1/customer-jarvis-draft';
const args=process.argv.slice(2);
if(args.length>1||args.length===1&&args[0]!=='--signed')throw Error('Use no args or --signed');
const signed=args.length===1;
const secret=process.env.CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET;
let count=0,phase='preflight';
const check=(v,label)=>{assert.ok(v,label);count++;console.log('PASS '+label)};
const post=(body,headers={})=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...headers},body,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
const expect=async(r,status,label)=>{check(r.status===status&&(await r.json()).error==='customer_channel_rejected',label)};
try{
 if(!signed){
  await expect(await post('{}'),503,'Live Core endpoint is deployed and disabled');
  await expect(await post('{}',{Origin:'https://maschine-os-portfolio-preview.onrender.com'}),503,'Disabled channel rejects browser');
 }else{
  check(typeof secret==='string'&&/^[a-f0-9]{64}$/.test(secret),'Dedicated secret supplied locally');
  phase='negative wire checks';
  await expect(await post('{}'),401,'Unsigned request denied');
  await expect(await post('{}',{'x-mos-customer-signature':'00'.repeat(32)}),401,'Invalid signature denied');
  const tenantId=randomUUID(),orderId=randomUUID(),userId=randomUUID(),capabilityId='landing_page.draft.generate',goal='Synthetic wire qualification – no customer data';
  const order={id:orderId,tenantId,goal,capabilityId,mode:'draft_only'};
  const approval=()=>({id:randomUUID(),userId,tenantId,orderId,goal,capabilityId,mode:'draft_only',approved:true,expiresAt:Date.now()+120000});
  const capability={tenantId,capabilityId,tenantScoped:true,evidenceFresh:true,availability:'verfügbar',riskClass:'draft_only'};
  const sign=raw=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v1:request\n'+raw).digest('hex');
  const auth={tenantId,orderId,approvalId:randomUUID(),goal,capabilityId,mode:'draft_only',expiresAt:Date.now()+120000,approved:true,tenantVerified:true,capabilityVerified:true};
  const stale=JSON.stringify({version:1,requestId:randomUUID(),issuedAt:Date.now()-60000,authority:auth,input:{}});
  await expect(await post(stale,{'x-mos-customer-signature':sign(stale)}),400,'Valid signature with stale timestamp rejected');
  const fresh=JSON.stringify({version:1,requestId:randomUUID(),issuedAt:Date.now(),authority:auth,input:{}});
  await expect(await post(fresh,{'x-mos-customer-signature':sign(fresh),Origin:'https://maschine-os-portfolio-preview.onrender.com'}),415,'Signed browser-origin request denied');
  phase='actual website client to actual Core';
  const client=makeNativeJarvisClient({env:{CUSTOMER_JARVIS_NATIVE_ENABLED:'true',CUSTOMER_JARVIS_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_CORE_PROJECT_REF:ref,CUSTOMER_JARVIS_DRAFT_CHANNEL_SECRET:secret}});
  const input={topic:'Digitale Wareneingangsprüfung',audience:'Lagerleiter in mittelständischen Betrieben',problem:'Papierprotokolle sind schwer auffindbar.',solution:'Digitale Checklisten bündeln Prüfstatus und Abweichungen.',offer:'Fiktiver Pilot zur digitalen Erfassung von Wareneingangsprüfungen.',benefits:['Einheitliche Prüfcheckliste','Nachvollziehbare Abweichungen','Übersicht über offene Prüffälle'],steps:['Prüffall anlegen','Checkliste abarbeiten','Ergebnis dokumentieren'],pageGoal:'lead',businessType:'b2b'};
  const q=await client.exchange({order,approval:approval(),capability,input:{topic:input.topic}});
  check(q.status==='needs_input'&&q.questions.some(x=>x.field==='audience')&&q.questions.some(x=>x.field==='offer'),'Actual signed question response verified');
  const d=await client.exchange({order,approval:approval(),capability,input});
  check(d.status==='draft_ready'&&d.reviewRequired===true&&d.productionReady===false,'Actual signed native draft verified');
  const p=d.payload;
  check(p.topic_title===input.topic&&p.target_audience===input.audience&&p.offer_text===input.offer&&p.offer_ref===null&&p.claims_verified===false&&JSON.stringify(p.benefits)===JSON.stringify(input.benefits),'Actual native payload uses supplied facts, no unrelated offer');
 }
 console.log('CORE WIRE PASS '+count+' checks. '+(signed?'Synthetic signed transport only; not tenant database qualification or authorization.':'Disabled channel only; no signed execution.'));
}catch(e){console.error('CORE WIRE FAIL at '+phase+'. '+(e instanceof assert.AssertionError?e.message:'Network or invalid response.'));process.exitCode=1}
