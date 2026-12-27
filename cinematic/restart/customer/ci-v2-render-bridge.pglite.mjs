// Native engine-compatible local proof; NOT actual parallel PG or hosted proof.
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {checkRenderBridge} from './ci-v2-render-bridge-fixture.mjs';
const db=new PGlite(),exec=s=>db.exec(s),query=(s,p=[])=>db.query(s,p),file=n=>readFile(new URL('./'+n,import.meta.url),'utf8');
try{
 await exec("create role anon nologin;create role authenticated nologin;create role customer_worker_runtime nologin;create schema auth;create schema customer_private;create table auth.users(id uuid primary key,email_confirmed_at timestamptz default now(),is_anonymous boolean default false,deleted_at timestamptz,banned_until timestamptz);create table auth.sessions(id uuid primary key,user_id uuid references auth.users,not_after timestamptz);create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;create function customer_private.current_session_active() returns boolean language sql stable as $$ select false $$;");
 await exec(await file('account-schema-proposal.sql'));await exec(await file('agent-queue-schema-proposal.sql'));await exec('alter table public.customer_agent_orders add constraint agent_order_identity unique(tenant_id,id)');await exec(await file('jarvis-native-receipts-schema-proposal.sql'));await exec(await file('runtime-session-identity-proposal.sql'));await exec(await file('jarvis-native-role-schema-proposal.sql'));await exec(await file('jarvis-native-runtime-schema-proposal.sql'));await exec(await file('jarvis-v2-protocol-schema-proposal.sql'));
 for(const name of ['ci-v2-boolean-identity.sql','ci-v2-private-artifact-review.sql','ci-v2-durable-render-review.sql','ci-v2-source-provenance-review.sql','ci-v2-source-boundary-review.sql','ci-v2-pending-intent-review.sql','ci-v2-render-bridge-fixture.sql']){
  const text=await file(name);await assert.rejects(exec(text),/Disposable customer_ci required/);
  await exec(text.replace(/do \$\$ begin[\s\S]*?end \$\$;/,''));
 }
 const roleQuery=async(role,sql,args=[])=>{await exec('set session authorization '+role);try{return await query(sql,args)}finally{await exec('set session authorization postgres')}};
 const writer=(s,p)=>roleQuery('ci_v2_source_writer',s,p),intent=(s,p)=>roleQuery('ci_v2_intent_runtime',s,p),renderer=(s,p)=>roleQuery('ci_v2_bridge_renderer',s,p),stager=(s,p)=>roleQuery('ci_dreview_stager',s,p),reviewer=(s,p)=>roleQuery('ci_dreview_reviewer',s,p);
 console.log('Render bridge PGlite PASS: '+(7+await checkRenderBridge({query,writer,intent,renderer,stager,reviewer,roleQuery}))+' assertions. Synthetic chain only; no hosted authority.');
}finally{await db.close()}
