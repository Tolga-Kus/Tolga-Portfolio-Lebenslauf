// Disposable customer_ci only. Actual restricted V2 runtime, two synthetic tenants.
// No hosted database, provider, new role/grant, or gateway activation.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeFixedV2Operations} from './jarvis-v2-fixed-operations.mjs';
export async function checkFixedV2Operations({query,runtime,people,coreCommit,proof}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGDATABASE!=='customer_ci'||runtime?.testOnly!==true||runtime?.protocol!==2||runtime?.available!==true)throw Error('Disposable V2 runtime required.');
 const checked=(await runtime.nativeQuery('select current_user as runtime,session_user as login,current_database() as db')).rows;
 assert.deepEqual(checked,[{runtime:'customer_jarvis_v2_runtime',login:'customer_jarvis_v2_login',db:'customer_ci'}]);
 assert.equal(people.length,2);
 const at=Date.now(),scopes=[];
 for(const p of people){
  const sessionId=randomUUID(),orderId=randomUUID();
  await query('insert into auth.sessions(id,user_id) values($1,$2)',[sessionId,p.user]);
  await query("insert into public.customer_agent_orders(id,tenant_id,created_by,slot,domain,goal) values($1,$2,$3,2,'logistics','CI fixed V2 operation test')",[orderId,p.tenant,p.user]);
  scopes.push({tenantId:p.tenant,orderId,userId:p.user,sessionId,expiresAt:at+60000,coreCommit});
 }
 const [a,b]=scopes;let portCalls=0,clock=at;
 const op=trustedScope=>makeFixedV2Operations({trustedScope,now:()=>clock,query:async(sql,values)=>{portCalls++;return runtime.nativeQuery(sql,values)}});
 const A=op(a),B=op(b),wrong=op({...a,sessionId:b.sessionId}),foreign=op({...a,tenantId:b.tenantId,orderId:b.orderId});
 const count=async(o,n,p)=>(await o.execute(n,p)).rows.length;
 const approvalId=randomUUID(),input={topic:'Synthetic fixed operation'},register={approvalId,input,goal:'CI fixed V2 operation test',expiresAt:at+50000,grantHash:proof};
 const receipt={approvalId,input,grantHash:proof,outcome:{status:'needs_input',tenantId:a.tenantId,orderId:a.orderId,approvalId,requestId:approvalId,resultRef:randomUUID(),questions:[{field:'audience',text:'Fiktive Zielgruppe?'}]}};
 const before=portCalls;
  for(const [name,args] of [['select 1',{}],['scopeDraft',{sessionId:b.sessionId}],['history',{tenantId:b.tenantId}],['completeReceipt',{...receipt,outcome:{...receipt.outcome,tenantId:b.tenantId}}]])await assert.rejects(A.execute(name,args),/V2_OPERATION_REJECTED/);
  assert.equal(portCalls,before);
  assert.equal(await count(A,'scopeDraft'),1);assert.equal(await count(B,'scopeHistory'),1);assert.equal(await count(B,'scopedGrant'),1);
  assert.equal(await count(wrong,'scopeDraft'),0);assert.equal(await count(foreign,'scopedGrant'),0);
  assert.equal(await count(wrong,'registerApproval',register),0);assert.equal(await count(foreign,'registerApproval',register),0);
  assert.equal(await count(A,'registerApproval',register),1);assert.equal(await count(A,'registerApproval',register),0);
  const own=(await A.execute('readApproval',{approvalId})).rows;
  assert.equal(own.length,1);assert.equal(own[0].tenant_id,a.tenantId);assert.equal(own[0].session_id,a.sessionId);
  assert.equal(await count(B,'readApproval',{approvalId}),0);assert.equal(await count(A,'history'),1);assert.equal(await count(B,'history'),0);
  await query("update auth.sessions set not_after=statement_timestamp()-interval '1 second' where id=$1",[a.sessionId]);
  for(const name of ['scopeDraft','scopeHistory','scopedGrant','history'])assert.equal(await count(A,name),0,name);
  assert.equal(await count(A,'readApproval',{approvalId}),0);assert.equal(await count(A,'completeReceipt',receipt),0);assert.equal(await count(B,'scopeDraft'),1);
  await query('update auth.sessions set not_after=null where id=$1',[a.sessionId]);
  assert.equal(await count(A,'completeReceipt',receipt),1);assert.equal(await count(A,'completeReceipt',receipt),0);
  assert.deepEqual((await A.execute('history')).rows[0].outcome,receipt.outcome);
  await query('delete from auth.sessions where id=$1',[a.sessionId]);
  assert.equal(await count(A,'history'),0);assert.equal(await count(A,'readApproval',{approvalId}),0);assert.equal(await count(B,'scopeDraft'),1);
  clock=a.expiresAt;const last=portCalls;
  await assert.rejects(A.execute('scopeDraft'),/V2_OPERATION_REJECTED/);assert.equal(portCalls,last);
  console.log('V2 fixed operations PostgreSQL PASS: all seven named operations, exact two-tenant/session binding, invalid calls never reach SQL, duplicate/expiry/revoke denial, receipt only; no hosted effect.');
 // Leave immutable synthetic receipts in the disposable database; the CI container is destroyed.
 // Do not exercise or add a DELETE privilege for approval/receipt storage.
}
