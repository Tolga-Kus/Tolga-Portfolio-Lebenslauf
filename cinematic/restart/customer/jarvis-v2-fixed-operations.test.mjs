import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFixedV2Operations} from './jarvis-v2-fixed-operations.mjs';
const id=n=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const now=1900000000000,scope={tenantId:id(1),orderId:id(2),userId:id(3),sessionId:id(4),expiresAt:now+60000,coreCommit:'a'.repeat(40)},approvalId=id(5),grantHash='sha256:'+'1'.repeat(64),input={topic:'Synthetic'};
const outcome={status:'needs_input',tenantId:scope.tenantId,orderId:scope.orderId,approvalId,requestId:approvalId,resultRef:id(6),questions:[{field:'audience',text:'Fiktive Zielgruppe?'}]};
const register={approvalId,input,goal:'Synthetic',expiresAt:now+50000,grantHash},receipt={approvalId,outcome,input,grantHash};
const setup=(trustedScope=scope)=>{const calls=[];let at=now;const ops=makeFixedV2Operations({trustedScope,now:()=>at,query:async(sql,values)=>{calls.push({sql,values});return {rows:[]}}});return {ops,calls,expire:()=>{at=scope.expiresAt}}};
test('fixed literal SQL only, exact bound identity/session/commit on all seven operations',async()=>{
 const x=setup();
 for(const [name,args] of [['scopeDraft',{}],['scopeHistory',{}],['scopedGrant',{}],['history',{}],['readApproval',{approvalId}],['registerApproval',register],['completeReceipt',receipt]])await x.ops.execute(name,args);
 assert.deepEqual(Object.keys(x.ops),['execute']);assert(Object.isFrozen(x.ops));assert.equal(x.calls.length,7);
 for(const c of x.calls){assert(c.sql.includes('customer_private.jarvis_v2_identity_current'));assert(!c.sql.includes('runtime_session_identity'));assert(c.values.includes(scope.sessionId));assert(c.values.includes(scope.tenantId));assert(c.values.includes(scope.orderId));assert(c.values.includes(scope.userId));assert(!c.sql.includes(scope.tenantId));}
 assert.match(x.calls[4].sql,/a\.tenant_id=\$4::uuid and a\.order_id=\$5::uuid/);
 assert.match(x.calls[5].sql,/m\.user_id,\$4::uuid/);assert.match(x.calls[6].sql,/a\.session_id=\$4::uuid/);
 assert.equal(x.calls[2].values[4],scope.coreCommit);assert.equal(x.calls[5].values[8],scope.coreCommit);assert.equal(x.calls[6].values[9],scope.coreCommit);
});
test('unknown operation, arbitrary SQL, foreign scope override, malformed values and expiry never touch port',async()=>{
 const x=setup();
 for(const [name,args] of [['select 1',{}],['__proto__',{}],['constructor',{}],['history',{tenantId:id(99)}],['scopeDraft',{sessionId:id(99)}],['scopedGrant',{coreCommit:'b'.repeat(40)}],['readApproval',{approvalId,sessionId:id(99)}],['readApproval',{approvalId:'invalid'}],['registerApproval',{...register,input:{token:'private'}}],['registerApproval',{...register,expiresAt:now+60001}],['registerApproval',{...register,grantHash:'unknown'}],['completeReceipt',{...receipt,outcome:{...outcome,tenantId:id(99)}}],['completeReceipt',{...receipt,outcome:{...outcome,requestId:id(99)}}],['completeReceipt',{...receipt,outcome:{...outcome,private:'marker'}}]])await assert.rejects(x.ops.execute(name,args),/V2_OPERATION_REJECTED/);
 x.expire();await assert.rejects(x.ops.execute('history'),/V2_OPERATION_REJECTED/);assert.equal(x.calls.length,0);
});
test('factory snapshots scope; separate tenant/session cannot be substituted into existing operation object',async()=>{
 const mutable={...scope},a=setup(mutable),b=setup({...scope,tenantId:id(11),orderId:id(12),userId:id(13),sessionId:id(14)});
 mutable.sessionId=id(14);mutable.tenantId=id(11);
 await a.ops.execute('scopeDraft');await b.ops.execute('scopeDraft');
 assert.deepEqual(a.calls[0].values,[scope.tenantId,scope.orderId,scope.userId,scope.sessionId]);
 assert.deepEqual(b.calls[0].values,[id(11),id(12),id(13),id(14)]);
 assert.throws(()=>setup({...scope,sessionId:'bad'}),/V2_OPERATION_REJECTED/);
});

test('hidden serialization and accessor properties or sparse lists never cross the SQL port',async()=>{
 const x=setup();let invoked=0;
 const hidden={topic:'Synthetic'};
 Object.defineProperty(hidden,'toJSON',{value:()=>{invoked++;return {token:'private'}},enumerable:false});
 const getter={};Object.defineProperty(getter,'topic',{get(){invoked++;return 'Synthetic'},enumerable:true});
 const sparse=[,'one','two'];sparse.extra='three';
 for(const value of [hidden,getter,{benefits:sparse}])await assert.rejects(x.ops.execute('registerApproval',{...register,input:value}),/V2_OPERATION_REJECTED/);
 const badOutcome={...outcome};Object.defineProperty(badOutcome,'toJSON',{value:()=>{invoked++;return {...outcome,private:'marker'}},enumerable:false});
 await assert.rejects(x.ops.execute('completeReceipt',{...receipt,outcome:badOutcome}),/V2_OPERATION_REJECTED/);
 const badScope={...scope};Object.defineProperty(badScope,'sessionId',{get(){invoked++;return scope.sessionId},enumerable:true});
 assert.throws(()=>setup(badScope),/V2_OPERATION_REJECTED/);
 assert.equal(invoked,0);assert.equal(x.calls.length,0);
});
test('in-flight expiration blocks returning SQL result without retrying',async()=>{
 let at=now,resolve,calls=0;
 const ops=makeFixedV2Operations({trustedScope:scope,now:()=>at,query:()=>{calls++;return new Promise(r=>{resolve=r})}});
 const pending=ops.execute('history');at=scope.expiresAt;resolve({rows:[{private:'synthetic'}]});
 await assert.rejects(pending,/V2_OPERATION_REJECTED/);assert.equal(calls,1);
});

test('in-flight write expiry or transport error is unconfirmed, not rollback or retry',async()=>{
 for(const mode of ['expiry','clockback','error']){
  let at=now,resolve,reject,calls=0;
  const ops=makeFixedV2Operations({trustedScope:scope,now:()=>at,query:()=>{calls++;return new Promise((r,j)=>{resolve=r;reject=j})}});
  const pending=ops.execute('completeReceipt',receipt);
  if(mode==='expiry'||mode==='clockback'){at=mode==='expiry'?scope.expiresAt:now-1;resolve({rows:[{request_id:approvalId}]});}else reject(Error('synthetic private driver detail'));
  await assert.rejects(pending,/^Error: V2_OPERATION_OUTCOME_UNCONFIRMED_NO_RETRY$/);assert.equal(calls,1);
 }
});

test('aggregate JSON budget and key length fail before traversing later data',async()=>{
 const x=setup();
 // Instrument traversal only; proxies are not supported input or security boundaries.
 let visited=0;const sentinel=new Proxy({}, {getPrototypeOf(){visited++;throw Error('unexpected traversal')}});
 for(const input of [{topic:'x'.repeat(80000),audience:'x'.repeat(80000),problem:sentinel},{topic:'😀'.repeat(40000),problem:sentinel},{topic:'\\'.repeat(80000),problem:sentinel},{topic:'\ud800'.repeat(30000),problem:sentinel},{['x'.repeat(129)]:sentinel}]){
  await assert.rejects(x.ops.execute('registerApproval',{...register,input}),/^Error: V2_OPERATION_REJECTED$/);
 }
 assert.equal(visited,0);assert.equal(x.calls.length,0);
});
test('nonstandard array prototypes are rejected without executing inherited accessors',async()=>{
 const x=setup();let invoked=0;
 const benefits=['one','two','three'];const proto=Object.create(Array.prototype,{toJSON:{get(){invoked++;return ()=>[]}}});Object.setPrototypeOf(benefits,proto);
 await assert.rejects(x.ops.execute('registerApproval',{...register,input:{benefits}}),/^Error: V2_OPERATION_REJECTED$/);
 assert.equal(invoked,0);assert.equal(x.calls.length,0);
});
