
/** Disposable customer_ci-only HTTP integration: separate V2 DB login/runtime,
 * synthetic invited requester and signed synthetic Core. No hosted grants,
 * real account credentials, payment, publication or HTML storage. */
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHmac,createHash} from 'node:crypto';
import {makeGateway} from '../visitor-ai/gateway.mjs';
import {checkFixedV2Operations} from './jarvis-v2-fixed-operations-postgres-fixture.mjs';
import {makeDisposableV2Runtime} from './jarvis-v2-gateway-runtime.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';
const origin='https://maschine-os-portfolio-preview.onrender.com',customer='https://nflwfylmyhyxsdozkkwy.supabase.co',core='https://auhccyenplvtcxxjicjg.supabase.co';
export async function checkCustomerV2GatewayHttp({query,Pool,coreCommit,proof}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||typeof Pool!=='function')throw Error('Disposable CI database required.');
 assert.equal((await query('select current_database() as db')).rows[0].db,'customer_ci');
 const password=randomBytes(32).toString('hex'); // Synthetic ephemeral CI login, never log it.
 const secret='22'.repeat(32);
 await query("create role customer_jarvis_v2_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls; create role customer_jarvis_v2_login login nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls password '"+password+"'; grant customer_jarvis_v2_runtime to customer_jarvis_v2_login with inherit false, set true");
 // Same narrow native approval/receipt privileges, only temporary CI database.
 // No production schema proposal/grants or existing role expansion here.
 await query(`grant usage on schema customer_private,public to customer_jarvis_v2_runtime;
 grant execute on function customer_private.jarvis_v2_identity_current(uuid,uuid) to customer_jarvis_v2_runtime;
 grant select(tenant_id,user_id,role,active) on public.customer_memberships to customer_jarvis_v2_runtime;
 create policy ci_v2_gateway_membership on public.customer_memberships for select to customer_jarvis_v2_runtime using(true);
 grant select(id,tenant_id,created_by,status,domain,goal) on public.customer_agent_orders to customer_jarvis_v2_runtime;
 create policy ci_v2_gateway_order on public.customer_agent_orders for select to customer_jarvis_v2_runtime using(true);
 grant select,insert on customer_private.jarvis_native_approvals,customer_private.jarvis_native_receipts to customer_jarvis_v2_runtime;
 create policy ci_v2_gateway_approval_read on customer_private.jarvis_native_approvals for select to customer_jarvis_v2_runtime using(true);
 create policy ci_v2_gateway_approval_insert on customer_private.jarvis_native_approvals for insert to customer_jarvis_v2_runtime with check(true);
 create policy ci_v2_gateway_receipt_read on customer_private.jarvis_native_receipts for select to customer_jarvis_v2_runtime using(true);
 create policy ci_v2_gateway_receipt_insert on customer_private.jarvis_native_receipts for insert to customer_jarvis_v2_runtime with check(true);
 grant select on customer_private.jarvis_runtime_identity,customer_private.jarvis_native_capability_grants to customer_jarvis_v2_runtime;
 create policy ci_v2_gateway_identity on customer_private.jarvis_runtime_identity for select to customer_jarvis_v2_runtime using(true);
 create policy ci_v2_gateway_grants on customer_private.jarvis_native_capability_grants for select to customer_jarvis_v2_runtime using(true);`);
 const people=['A','B'].map(label=>({label,user:randomUUID(),session:randomUUID(),tenant:randomUUID(),order:randomUUID()}));
 for(const p of people){
  await query('insert into auth.users(id) values($1)',[p.user]);
  await query('insert into auth.sessions(id,user_id) values($1,$2)',[p.session,p.user]);
  await query("insert into public.customer_tenants(id,name) values($1,'Synthetic gateway')",[p.tenant]);
  await query("insert into public.customer_memberships(user_id,tenant_id,role) values($1,$2,'member')",[p.user,p.tenant]);
  await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,1,'logistics','CI V2 HTTP only')",[p.order,p.tenant,p.user]);
  await query("insert into customer_private.jarvis_native_capability_grants(tenant_id,capability_id,core_project_ref,core_commit,evidence_hash,checked_at,expires_at,enabled) values($1,'landing_page.draft.generate','auhccyenplvtcxxjicjg',$2,$3,statement_timestamp()-interval '1 minute',statement_timestamp()+interval '10 minutes',true)",[p.tenant,coreCommit,proof]);
  p.bearer='Bearer '+Buffer.from('{"alg":"fixture"}').toString('base64url')+'.'+Buffer.from(JSON.stringify({iss:customer+'/auth/v1',aud:'authenticated',role:'authenticated',is_anonymous:false,sub:p.user,session_id:p.session,exp:Math.floor(Date.now()/1000)+600})).toString('base64url')+'.fixture';
 }
 const pool=new Pool({host:'localhost',port:5432,database:'customer_ci',user:'customer_jarvis_v2_login',password,ssl:false,max:2,connectionTimeoutMillis:5000,statement_timeout:5000});
 const runtime=await makeDisposableV2Runtime({pool,commit:coreCommit});
 assert.equal(runtime.available,true);
 const identity=(await runtime.nativeQuery('select current_user as runtime,session_user as login,current_database() as db')).rows[0];
 assert.deepEqual(identity,{runtime:'customer_jarvis_v2_runtime',login:'customer_jarvis_v2_login',db:'customer_ci'});
 for(const forbidden of ['select * from customer_private.runtime_session_identity(null::uuid,null::uuid)','select * from auth.sessions','update public.customer_memberships set active=false','delete from customer_private.jarvis_native_receipts','select * from customer_private.product_packages'])await assert.rejects(runtime.nativeQuery(forbidden));
 const env={CUSTOMER_ACCOUNTS_ENABLED:'true',CUSTOMER_PROJECT_ISOLATION_CONFIRMED:'true',CUSTOMER_SUPABASE_URL:customer,CUSTOMER_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_synthetic_gateway_test',CUSTOMER_JARVIS_NATIVE_PROTOCOL:'v2',CUSTOMER_JARVIS_V2_ENABLED:'true',CUSTOMER_JARVIS_V2_STORAGE_VERIFIED:'true',CUSTOMER_JARVIS_V2_CORE_DESTINATION_VERIFIED:'true',CUSTOMER_JARVIS_V2_DB_SSL_ENFORCEMENT_CONFIRMED:'true',CUSTOMER_JARVIS_V2_BINDING_REPO_VERIFIED:'true',CUSTOMER_JARVIS_V2_HTML_STORAGE_VERIFIED:'true',CUSTOMER_AGENT_QUEUE_RLS_VERIFIED:'true',CUSTOMER_JARVIS_V2_CORE_PROJECT_REF:'auhccyenplvtcxxjicjg',CUSTOMER_JARVIS_V2_CORE_COMMIT:coreCommit,CUSTOMER_JARVIS_V2_DRAFT_CHANNEL_SECRET:secret,CUSTOMER_JARVIS_V2_DB_HOST:'db.nflwfylmyhyxsdozkkwy.supabase.co',CUSTOMER_JARVIS_V2_DB_PASSWORD:password,CUSTOMER_JARVIS_V2_DB_CA:'-----BEGIN CERTIFICATE----- synthetic-only'};
 const sign=(d,raw)=>createHmac('sha256',Buffer.from(secret,'hex')).update('mos-customer-draft-v2:'+d+'\n'+raw).digest('hex');
 const hash=raw=>createHash('sha256').update(raw).digest('hex');
 let upstreamCalls=0;
 const upstream=async(url,o)=>{
  const u=new URL(url),p=people.find(x=>x.bearer===o.headers?.Authorization);
  if(u.origin===customer){
   if(u.pathname==='/auth/v1/settings')return Response.json({disable_signup:true,mailer_autoconfirm:false,external:{email:true,anonymous_users:false}});
   if(!p)return Response.json({}, {status:401});
   if(u.pathname==='/auth/v1/user')return Response.json({id:p.user,is_anonymous:false,email_confirmed_at:'2026-01-01'});
   if(u.pathname==='/rest/v1/customer_memberships'){
    assert.equal(u.searchParams.get('user_id'),'eq.'+p.user);
    const rows=(await runtime.nativeQuery('select tenant_id,role from public.customer_memberships where user_id=$1 and active',[p.user])).rows;return Response.json(rows);
   }
  }
  if(u.origin===core&&u.pathname==='/functions/v1/customer-jarvis-draft-v2'){
   upstreamCalls++;assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers['x-mos-customer-signature'],sign('request',o.body));
   const q=JSON.parse(o.body);assert.equal(q.tenantId,people[1].tenant);assert.equal(q.orderId,people[1].order);assert.equal(q.version,2);assert.equal(q.requestId,q.approvalId);
   const scope={tenantId:q.tenantId,orderId:q.orderId,approvalId:q.approvalId};
   const outcome={...scope,status:'draft_ready',productionReady:false,reviewRequired:true,payload:pilotPayload()};
   const raw=JSON.stringify({version:2,requestId:q.requestId,issuedAt:q.issuedAt,requestHash:'sha256:'+hash(o.body),result:{kind:'ready',resultRef:randomUUID(),replayed:false,outcome}});
   return new Response(raw,{status:200,headers:{'content-type':'application/json','x-mos-customer-signature':sign('response',raw)}});
  }
  throw Error('CI unexpected upstream');
 };
 // Test-only repository readiness markers: no fake production persistence.
 // This route is draft generation ONLY; invoking render storage is a test failure.
 const bindingRepo={kind:'synthetic_ci_binding',available:true,loadStoredBinding(){assert.fail('draft route must not load render binding')}};
 const artifactRepo={kind:'synthetic_ci_artifact',available:true,put(){assert.fail('draft route must not store HTML')},get(){assert.fail('draft route must not load HTML')}};
 const withServer=async(config,fn)=>{const s=makeGateway(config);await new Promise(r=>s.listen(0,'127.0.0.1',r));try{await fn('http://127.0.0.1:'+s.address().port)}finally{await new Promise(r=>s.close(r))}};
 const baseConfig={env,upstream,nativeV2Runtime:runtime,nativeQuery:()=>assert.fail('V1 query fallback'),resolveNativeCapability:()=>assert.fail('V1 grant fallback')};
 const target={tenantId:people[1].tenant,orderId:people[1].order};
 const post=(base,path,body,bearer,site=origin)=>fetch(base+'/account/native-jarvis/'+path,{method:'POST',headers:{Origin:site,'Content-Type':'application/json',...(bearer?{Authorization:bearer}:{})},body:JSON.stringify(body)});
 try{
  await checkFixedV2Operations({query,runtime,people,coreCommit,proof});
  await withServer(baseConfig,async base=>{
   const config=await fetch(base+'/account/config',{headers:{Origin:origin}});assert.equal((await config.json()).nativeJarvis,false);
   assert.equal((await post(base,'exchange',{...target,approved:true,input:pilotInput},people[1].bearer)).status,503);
   assert.equal(upstreamCalls,0);
  });
  await withServer({...baseConfig,studioBindingRepo:bindingRepo,studioArtifactRepo:artifactRepo},async base=>{
   const config=await fetch(base+'/account/config',{headers:{Origin:origin}});assert.equal((await config.json()).nativeJarvis,true);
   const request={...target,approved:true,input:pilotInput};
   assert.equal((await post(base,'exchange',request,null)).status,403);
   assert.equal((await post(base,'exchange',request,people[0].bearer)).status,403);
   assert.equal((await post(base,'exchange',request,people[1].bearer,'https://foreign.example')).status,403);
   assert.equal((await post(base,'exchange',{...request,approved:false},people[1].bearer)).status,400);
   assert.equal(upstreamCalls,0);
   const receipt=await post(base,'exchange',request,people[1].bearer);assert.equal(receipt.status,200);assert.equal(receipt.headers.get('cache-control'),'no-store');
   const body=await receipt.json();assert.equal(body.outcome.status,'draft_ready');assert.equal(body.outcome.productionReady,false);assert.equal(body.outcome.reviewRequired,true);assert.equal(body.outcome.requestId,body.outcome.approvalId);
   assert.equal(upstreamCalls,1);
   const hist=await post(base,'history',target,people[1].bearer);assert.equal(hist.status,200);assert.deepEqual((await hist.json()).exchanges[0].outcome,body.outcome);
   assert.equal((await post(base,'history',target,people[0].bearer)).status,403);
   assert.equal((await post(base,'exchange',request,people[1].bearer)).status,409);assert.equal(upstreamCalls,1);
   const stored=(await runtime.nativeQuery("select a.protocol_version,r.request_id,r.outcome from customer_private.jarvis_native_approvals a join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id where a.tenant_id=$1 and a.order_id=$2",[target.tenantId,target.orderId])).rows;
   assert.equal(stored.length,1);assert.equal(stored[0].protocol_version,2);assert.equal(stored[0].request_id,body.outcome.requestId);assert.deepEqual(stored[0].outcome,body.outcome);
   const absent=await fetch(base+'/account/studio/render',{method:'POST',headers:{Origin:origin,Authorization:people[1].bearer,'Content-Type':'application/json'},body:'{}'});assert.equal(absent.status,404);
  });
  console.log('V2 requester HTTP gateway PASS: dedicated disposable login/runtime, independent bearer/session, foreign tenant denial, explicit V2 route only, signed synthetic Core and actual persisted receipt, missing repository disables, no HTML render or new route.');
 }finally{await runtime.close()}
}
