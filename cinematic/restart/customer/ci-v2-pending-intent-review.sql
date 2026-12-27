-- Disposable review-only pre-existing synthetic planner mapping + pending intent.
-- NOT a hosted migration, actual Core mission mapping, approval or artifact.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_v2_intent_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private to ci_v2_intent_runtime;

-- This fixture represents a trusted planner's step BEFORE the source exchange.
-- No native Customer mission relation currently exists. Neither approval slot
-- nor order id is a mission/step. Only disposable admin can seed this mapping.
create table customer_private.ci_v2_fixture_planned_step (
 mission_id uuid not null,
 step_index integer not null check(step_index between 0 and 10000),
 tenant_id uuid not null,
 order_id uuid not null,
 requester uuid not null,
 session_id uuid not null,
 expected_request_id uuid not null unique,
 plan_bytes bytea not null check(octet_length(plan_bytes) between 2 and 4096),
 plan_sha256 text not null check(plan_sha256='sha256:'||encode(sha256(plan_bytes),'hex')),
 check(plan_bytes=convert_to((convert_from(plan_bytes,'UTF8')::jsonb)::text,'UTF8')),
 planned_at timestamptz not null default clock_timestamp(),
 primary key(mission_id,step_index),
 foreign key(tenant_id,order_id) references public.customer_agent_orders(tenant_id,id) on delete restrict,
 check(mission_id<>order_id and mission_id<>expected_request_id),
 check(convert_from(plan_bytes,'UTF8')::jsonb=jsonb_build_object(
   'kind','synthetic_ci_planned_step','missionId',mission_id::text,'stepIndex',step_index,
   'tenantId',tenant_id::text,'orderId',order_id::text,'userId',requester::text,
   'sessionId',session_id::text,'expectedRequestId',expected_request_id::text,
   'capabilityId','landing_page.draft.generate'))
);
create table customer_private.ci_v2_pending_source_intent (
 intent_id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique references customer_private.ci_v2_source_provenance(request_id) on delete restrict,
 mission_id uuid not null,
 step_index integer not null,
 result_ref uuid not null,
 source_plan_sha256 text not null check(source_plan_sha256~'^sha256:[a-f0-9]{64}$'),
 input_pg_sha256 text not null check(input_pg_sha256~'^sha256:[a-f0-9]{64}$'),
 outcome_pg_sha256 text not null check(outcome_pg_sha256~'^sha256:[a-f0-9]{64}$'),
 grant_evidence_hash text not null check(grant_evidence_hash~'^sha256:[a-f0-9]{64}$'),
 grant_qualified_commit text not null check(grant_qualified_commit~'^[a-f0-9]{40}$'),
 state text not null default 'pending_review' check(state='pending_review'),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 check(intent_id<>request_id and expires_at>created_at and expires_at<=created_at+interval '5 minutes'),
 foreign key(mission_id,step_index) references customer_private.ci_v2_fixture_planned_step(mission_id,step_index) on delete restrict,
 unique(mission_id,step_index)
);
alter table customer_private.ci_v2_fixture_planned_step enable row level security;
alter table customer_private.ci_v2_pending_source_intent enable row level security;
revoke all on customer_private.ci_v2_fixture_planned_step,customer_private.ci_v2_pending_source_intent from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_intent_runtime,ci_v2_source_writer,ci_v2_source_reader;

-- Source boundary locks exact Auth/user/session, owner, approval, order, receipt,
-- proof and grant. This definer is disposable admin-owned; no runtime table grants.
-- Caller provides independently authenticated scope and qualified grant, NEVER
-- missionId, stepIndex, intentId, resultRef or hashes from browser data.
create function customer_private.ci_v2_pending_intent_issue(
 p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_approval uuid,p_jwt_exp bigint,p_commit text,p_grant text
) returns table(intent_id uuid) language plpgsql volatile security definer set search_path='' as $$
declare src record; plan record; expires timestamptz; at timestamptz;
begin
 if current_setting('transaction_isolation')<>'read committed' then return; end if;
 select * into src from customer_private.ci_v2_source_read(p_tenant,p_order,p_user,p_session,p_approval,p_jwt_exp,p_commit,p_grant);
 if not found then return; end if;
 select s.* into plan from customer_private.ci_v2_fixture_planned_step s
 join customer_private.jarvis_native_receipts r on r.request_id=s.expected_request_id
 where s.expected_request_id=p_approval and s.tenant_id=p_tenant and s.order_id=p_order and s.requester=p_user and s.session_id=p_session
 and s.planned_at<=r.received_at and s.plan_sha256='sha256:'||encode(sha256(s.plan_bytes),'hex')
 for share of s;
 if not found then return; end if;
 -- All authority rows already locked; use their current times after any wait.
 if not customer_private.ci_v2_source_identity_locked(p_user,p_session) then return; end if;
 at:=clock_timestamp();
 select least(at+interval '5 minutes',a.expires_at,g.expires_at,g.checked_at+interval '24 hours',
    coalesce(s.not_after,'infinity'::timestamptz),to_timestamp(p_jwt_exp::double precision/1000))
 into expires from customer_private.jarvis_native_approvals a
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id
 join auth.sessions s on s.id=a.session_id and s.user_id=a.requester
 where a.approval_id=p_approval and a.tenant_id=p_tenant and a.order_id=p_order and a.requester=p_user and a.session_id=p_session
 and g.enabled and g.core_commit=p_commit and g.evidence_hash=p_grant;
 if not found or expires<=clock_timestamp() then return; end if;
 return query insert into customer_private.ci_v2_pending_source_intent(request_id,mission_id,step_index,result_ref,source_plan_sha256,input_pg_sha256,outcome_pg_sha256,grant_evidence_hash,grant_qualified_commit,created_at,expires_at)
 values(p_approval,plan.mission_id,plan.step_index,src.result_ref,plan.plan_sha256,src.input_sha256,src.outcome_sha256,src.grant_evidence_hash,src.grant_qualified_commit,at,expires)
 on conflict do nothing returning ci_v2_pending_source_intent.intent_id;
end $$;

-- Pending intent readback alone is NOT render approval. Returns exact source
-- bytes and a bare-hash binding only from independently persisted rows.
create function customer_private.ci_v2_pending_intent_read(
 p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_approval uuid,p_jwt_exp bigint,p_commit text,p_grant text,p_intent uuid
) returns table(binding jsonb,active_owner boolean,protocol_version smallint,capability text,grant_enabled boolean,
 grant_checked_ms bigint,session_expires_ms bigint,approval_expires_ms bigint,grant_expires_ms bigint,intent_expires_ms bigint,
 intent_state text,input_bytes bytea,outcome_bytes bytea)
 language plpgsql volatile security definer set search_path='' as $$
declare src record; i record; t record;
begin
 if current_setting('transaction_isolation')<>'read committed' then return; end if;
 select * into src from customer_private.ci_v2_source_read(p_tenant,p_order,p_user,p_session,p_approval,p_jwt_exp,p_commit,p_grant);
 if not found then return; end if;
 select x.*,s.plan_sha256 as actual_plan into i from customer_private.ci_v2_pending_source_intent x
 join customer_private.ci_v2_fixture_planned_step s on s.mission_id=x.mission_id and s.step_index=x.step_index
 join customer_private.jarvis_native_receipts r on r.request_id=x.request_id
 where x.intent_id=p_intent and x.request_id=p_approval and x.result_ref=src.result_ref and x.state='pending_review'
 and x.source_plan_sha256=s.plan_sha256 and s.plan_sha256='sha256:'||encode(sha256(s.plan_bytes),'hex')
 and s.expected_request_id=p_approval and s.tenant_id=p_tenant and s.order_id=p_order and s.requester=p_user and s.session_id=p_session
 and s.planned_at<=r.received_at and x.input_pg_sha256=src.input_sha256 and x.outcome_pg_sha256=src.outcome_sha256
 and x.grant_evidence_hash=src.grant_evidence_hash and x.grant_qualified_commit=src.grant_qualified_commit
 for share of x,s;
 if not found or i.expires_at<=clock_timestamp() or not customer_private.ci_v2_source_identity_locked(p_user,p_session) then return; end if;
 select g.checked_at,g.expires_at as grant_expires,a.expires_at as approval_expires,
  least(coalesce(s.not_after,'infinity'::timestamptz),to_timestamp(p_jwt_exp::double precision/1000)) as session_expires
 into t from customer_private.jarvis_native_approvals a
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id
 join auth.sessions s on s.id=a.session_id and s.user_id=a.requester
 where a.approval_id=p_approval and a.tenant_id=p_tenant and a.order_id=p_order and a.requester=p_user and a.session_id=p_session
 and g.enabled and g.core_commit=p_commit and g.evidence_hash=p_grant;
 if not found or least(t.grant_expires,t.approval_expires,t.session_expires,t.checked_at+interval '24 hours',i.expires_at)<=clock_timestamp() then return; end if;
 if src.input_sha256!~'^sha256:[a-f0-9]{64}$' or src.grant_evidence_hash!~'^sha256:[a-f0-9]{64}$' then return; end if;
 return query select jsonb_build_object('tenantId',p_tenant::text,'userId',p_user::text,'sessionId',p_session::text,'orderId',p_order::text,
  'approvalId',p_approval::text,'requestId',p_approval::text,'missionId',i.mission_id::text,'resultRef',i.result_ref::text,
  'intentId',i.intent_id::text,'stepIndex',i.step_index,'approvedInputHash',substring(src.input_sha256 from 8),
  'coreCommit',src.grant_qualified_commit,'grantEvidenceHash',substring(src.grant_evidence_hash from 8)),
  true,2::smallint,'landing_page.draft.generate'::text,true,
  floor(extract(epoch from t.checked_at)*1000)::bigint,floor(extract(epoch from t.session_expires)*1000)::bigint,
  floor(extract(epoch from t.approval_expires)*1000)::bigint,floor(extract(epoch from t.grant_expires)*1000)::bigint,
  floor(extract(epoch from i.expires_at)*1000)::bigint,i.state,src.input_bytes,src.outcome_bytes;
end $$;
revoke all on function customer_private.ci_v2_pending_intent_issue(uuid,uuid,uuid,uuid,uuid,bigint,text,text),customer_private.ci_v2_pending_intent_read(uuid,uuid,uuid,uuid,uuid,bigint,text,text,uuid) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_writer,ci_v2_source_reader;
grant execute on function customer_private.ci_v2_pending_intent_issue(uuid,uuid,uuid,uuid,uuid,bigint,text,text),customer_private.ci_v2_pending_intent_read(uuid,uuid,uuid,uuid,uuid,bigint,text,text,uuid) to ci_v2_intent_runtime;
