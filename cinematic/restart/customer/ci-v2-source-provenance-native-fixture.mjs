// Mandatory native CI fixture, called after the disposable Customer V2 schema.
// No production authority, no credentials beyond the existing CI test login.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {checkSourceProvenance} from './ci-v2-source-provenance-fixture.mjs';
export async function checkCustomerSourceProvenanceNative({query,Pool}){
 if(process.env.GITHUB_ACTIONS!=='true'||process.env.PGHOST!=='localhost'||process.env.PGPORT!=='5432'||process.env.PGDATABASE!=='customer_ci'||process.env.PGUSER!=='postgres'||process.env.PGPASSWORD!=='ci-only-not-a-real-secret'||!process.env.PG_TEST_MODULE||typeof Pool!=='function')throw Error('Disposable customer_ci required.');
 assert.deepEqual((await query('select current_database() db,session_user login')).rows,[{db:'customer_ci',login:'postgres'}]);
 await query(await readFile(new URL('./ci-v2-source-provenance-review.sql',import.meta.url),'utf8'));
 const pool=new Pool({host:'localhost',port:5432,database:'customer_ci',user:'postgres',password:process.env.PGPASSWORD,ssl:false,max:1,connectionTimeoutMillis:5000,statement_timeout:8000});
 let c;
 try{
  c=await pool.connect();
  const q=(s,p=[])=>c.query(s,p),exec=s=>c.query(s);
  const count=await checkSourceProvenance({query:q,exec});
  console.log('Native source provenance review PASS: '+count+' assertions (disposable admin fixture only).');
 }finally{if(c)c.release();await pool.end()}
}
