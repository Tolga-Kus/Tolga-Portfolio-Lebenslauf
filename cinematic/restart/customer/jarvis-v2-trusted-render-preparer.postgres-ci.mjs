// Disposable native PostgreSQL byte/digest bridge qualification only. No
// hosted DB, production schema, grants, permissions, service or mutations.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {makeTrustedRenderPreparer} from './jarvis-v2-trusted-render-preparer.mjs';
import {pilotInput,pilotPayload} from './jarvis-v2-landing-validator.fixture.mjs';

const env=process.env;
if(env.GITHUB_ACTIONS!=='true'||env.PGHOST!=='localhost'||env.PGPORT!=='5432'||
 env.PGDATABASE!=='customer_ci'||env.PGUSER!=='postgres'||env.PGPASSWORD!=='ci-only-not-a-real-secret'||
 !env.GITHUB_WORKSPACE||env.PG_TEST_MODULE!==join(env.GITHUB_WORKSPACE,'node_modules/pg/lib/index.js'))throw Error('Disposable CI database required.');
const pg=await import(pathToFileURL(env.PG_TEST_MODULE).href);
const client=new pg.default.Client({host:'localhost',port:5432,database:'customer_ci',user:'postgres',password:'ci-only-not-a-real-secret',ssl:false,connectionTimeoutMillis:5000,statement_timeout:5000});
const hash=b=>createHash('sha256').update(b).digest('hex');
const now=1900000000000;
const bindingBase=()=>{const approval=randomUUID();return {tenantId:randomUUID(),userId:randomUUID(),sessionId:randomUUID(),orderId:randomUUID(),approvalId:approval,requestId:approval,missionId:randomUUID(),resultRef:randomUUID(),intentId:randomUUID(),stepIndex:1,coreCommit:'a'.repeat(40),grantEvidenceHash:'b'.repeat(64)}};
const outcomeFor=(b,payload)=>({status:'draft_ready',tenantId:b.tenantId,orderId:b.orderId,approvalId:b.approvalId,requestId:b.requestId,resultRef:b.resultRef,productionReady:false,reviewRequired:true,payload});
let count=0;
const check=(actual,expected)=>{assert.deepEqual(actual,expected);count++};
try{
 await client.connect();
 const {rows:[db]}=await client.query("select current_database() as db,current_user as u,version() like 'PostgreSQL 17.%' as pg17");
 check(db,{db:'customer_ci',u:'postgres',pg17:true});
 await client.query('begin');
 // All writes target one private session-local temp table. No production table,
 // role, migration, schema or extension is installed. Always rolled back.
 await client.query('create temp table trusted_render_byte_fixture(id uuid primary key, binding jsonb not null, input jsonb not null, outcome jsonb not null) on commit drop');
 const put=async(b,i,o)=>{
  await client.query('insert into pg_temp.trusted_render_byte_fixture(id,binding,input,outcome) values($1,$2::jsonb,$3::jsonb,$4::jsonb)',[b.approvalId,JSON.stringify(b),i,JSON.stringify(o)]);
  const {rows:[r]}=await client.query("select encode(sha256(convert_to(input::text,'UTF8')),'hex') as h from pg_temp.trusted_render_byte_fixture where id=$1",[b.approvalId]);
  return {...b,approvedInputHash:r.h};
 };
 const read=async wanted=>{
  const {approvedInputHash,...scope}=wanted;void approvedInputHash;
  // Scope all synthetic fields together; never echo requested values as proof.
  // This is a byte-transport fixture, NOT the future live owner/grant reader.
  const {rows}=await client.query("select binding,convert_to(input::text,'UTF8') as input_bytes,convert_to(outcome::text,'UTF8') as outcome_bytes,encode(sha256(convert_to(input::text,'UTF8')),'hex') as h from pg_temp.trusted_render_byte_fixture where id=$1 and binding=$2::jsonb",[scope.approvalId,JSON.stringify(scope)]);
  if(rows.length!==1)return null;
  const r=rows[0];assert(Buffer.isBuffer(r.input_bytes));assert(Buffer.isBuffer(r.outcome_bytes));
  return {binding:{...r.binding,approvedInputHash:r.h},activeOwner:true,protocolVersion:2,capability:'landing_page.draft.generate',grantEnabled:true,grantCheckedAt:now-1,sessionExpiresAt:now+1000,approvalExpiresAt:now+1000,grantExpiresAt:now+1000,intentExpiresAt:now+1000,intentState:'pending_review',inputBytes:r.input_bytes,outcomeBytes:r.outcome_bytes};
 };
 const b=bindingBase(),valid=await put(b,JSON.stringify(pilotInput),outcomeFor(b,pilotPayload()));
 const row=await read(valid);check(hash(row.inputBytes),valid.approvedInputHash);check(hash(row.inputBytes)===hash(Buffer.from(JSON.stringify(pilotInput))),false);
 check(row.inputBytes.includes(Buffer.from('Prüfcheckliste','utf8')),true);
 const prep=makeTrustedRenderPreparer({readVerifiedSource:read,now:()=>now});
 const proof=prep.inspect(await prep.prepare(valid),valid);
 check(proof.approvedInputHash,valid.approvedInputHash);check(proof.sourceOutcomeHash,hash(row.outcomeBytes));check(hash(proof.bytes),proof.receipt.contentHash);
 check(proof.renderApprovalIssued,false);check(proof.receipt.storage,'none');
 check(proof.bytes.includes(Buffer.from('Einheitliche Prüfcheckliste','utf8')),true);
 for(const key of ['tenantId','userId','sessionId','resultRef','intentId']){
  await assert.rejects(()=>prep.prepare({...valid,[key]:randomUUID()}),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 }
 const tampered=makeTrustedRenderPreparer({readVerifiedSource:async x=>{const r=await read(x);const inputBytes=Buffer.from(r.inputBytes);inputBytes[1]^=1;return {...r,inputBytes}},now:()=>now});
 await assert.rejects(()=>tampered.prepare(valid),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 const reserialized=makeTrustedRenderPreparer({readVerifiedSource:async x=>{const r=await read(x);return {...r,inputBytes:Buffer.from(JSON.stringify(pilotInput))}},now:()=>now});
 await assert.rejects(()=>reserialized.prepare(valid),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 const alteredOutcome=makeTrustedRenderPreparer({readVerifiedSource:async x=>{const r=await read(x),o=JSON.parse(r.outcomeBytes.toString('utf8'));o.payload.problem='Nicht bestätigter Inhalt';return {...r,outcomeBytes:Buffer.from(JSON.stringify(o))}},now:()=>now});
 await assert.rejects(()=>alteredOutcome.prepare(valid),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 // Unicode NFC vs NFD: identical under normalization but different approved
 // byte identities. The actual valid renderer must work for both inputs.
 const nfd=structuredClone(pilotInput);nfd.benefits[0]=nfd.benefits[0].normalize('NFD');
 const nfdPayload=pilotPayload();nfdPayload.benefits[0]=nfd.benefits[0];
 check(nfd.benefits[0]===pilotInput.benefits[0],false);check(nfd.benefits[0].normalize('NFC'),pilotInput.benefits[0]);
 const u=bindingBase(),unicode=await put(u,JSON.stringify(nfd),outcomeFor(u,nfdPayload)),unicodeRow=await read(unicode);
 check(unicode.approvedInputHash===valid.approvedInputHash,false);check(hash(unicodeRow.inputBytes),unicode.approvedInputHash);
 const unicodeProof=prep.inspect(await prep.prepare(unicode),unicode);
 check(unicodeProof.bytes.includes(Buffer.from(nfd.benefits[0],'utf8')),true);
 // JSONB numeric scale: PostgreSQL compares these inputs equal while ::text
 // and exact digests differ. JS parses both to the same Number. The landing
 // schema forbids extra numeric input, so even exact hashes must be denied.
 const numeric=(literal)=>JSON.stringify(pilotInput).slice(0,-1)+',"numericProbe":'+literal+'}';
 const x=bindingBase(),y=bindingBase();
 const p=await put(x,numeric('1000.00'),outcomeFor(x,pilotPayload())),q=await put(y,numeric('1e3'),outcomeFor(y,pilotPayload()));
 const left=await read(p),right=await read(q);
 const {rows:[equal]}=await client.query('select a.input=b.input as equal from pg_temp.trusted_render_byte_fixture a cross join pg_temp.trusted_render_byte_fixture b where a.id=$1 and b.id=$2',[p.approvalId,q.approvalId]);
 check(equal.equal,true);check(JSON.parse(left.inputBytes.toString('utf8')),JSON.parse(right.inputBytes.toString('utf8')));
 check(left.inputBytes.includes(Buffer.from('1000.00')),true);check(right.inputBytes.includes(Buffer.from('1000.00')),false);
 check(hash(left.inputBytes),p.approvedInputHash);check(hash(right.inputBytes),q.approvedInputHash);check(p.approvedInputHash===q.approvedInputHash,false);
 await assert.rejects(()=>prep.prepare(p),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 await assert.rejects(()=>prep.prepare(q),/TRUSTED_RENDER_UNCONFIRMED/);count++;
 await client.query('rollback');
 const {rows:[clean]}=await client.query("select to_regclass('pg_temp.trusted_render_byte_fixture') is null as gone");
 check(clean.gone,true);
 console.log('Trusted renderer native PostgreSQL PASS: '+count+' assertions, exact persisted UTF8/JSONB digests incl Unicode and numeric scale, real private renderer, no hosted effects.');
}finally{
 // Roll back even if an assertion fails; terminating the connection drops
 // session-local state as well. Never retry any unconfirmed external operation.
 try{await client.query('rollback')}catch{}
 await client.end();
}
