// Actual PostgreSQL-compatible persistence across a close/reopen, not native
// concurrent PostgreSQL lock proof or hosted authority.
import {PGlite} from '@electric-sql/pglite';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {checkConsumerReservations} from './ci-v3-consumer-reservation-fixture.mjs';
const dir=await mkdtemp(join(tmpdir(),'mos-v3-consumer-ci-'));let db=new PGlite(dir);
const exec=s=>db.exec(s),query=(s,p=[])=>db.query(s,p);
try{
 await exec('create role anon nologin;create role authenticated nologin;create role customer_worker_runtime nologin;create role customer_jarvis_runtime nologin;create schema customer_private');
 const text=await readFile(new URL('./ci-v3-consumer-reservation-review.sql',import.meta.url),'utf8');
 await assert.rejects(exec(text),/Disposable customer_ci required/);
 await exec(text.replace(/do \$\$ begin[\s\S]*?end \$\$;/,''));
 const roleQuery=async(role,s,p=[])=>{await exec('set session authorization '+role);try{return await query(s,p)}finally{await exec('set session authorization postgres')}};
 const writer=(s,p)=>roleQuery('ci_v3_consumer_runtime',s,p);
 const reopen=async()=>{await db.close();db=new PGlite(dir);await db.waitReady};
 console.log('V3 durable consumer PGlite persistence PASS: '+(1+await checkConsumerReservations({query,writer,roleQuery,reopen}))+' assertions; disposable only.');
}finally{await db.close();await rm(dir,{recursive:true,force:true})}
