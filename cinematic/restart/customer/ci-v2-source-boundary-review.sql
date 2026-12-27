-- DISPOSABLE CI ONLY. No hosted grants, migration, credentials or runtime access.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_v2_source_writer nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create role ci_v2_source_reader nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private to ci_v2_source_writer,ci_v2_source_reader;

-- Internal helper, deliberately NOT callable by either runtime.
-- User then session locks serialize only mutations to these exact Auth rows.
-- No Auth row projection, JWT token or refresh-token state is returned.
create function customer_private.ci_v2_source_identity_locked(p_user uuid,p_session uuid)
returns boolean language plpgsql volatile security definer set search_path='' as $$
declare u record; s record; at timestamptz;
begin
 if current_setting('transaction_isolation')<>'read committed' then return false; end if;
 select email_confirmed_at,is_anonymous,deleted_at,banned_until into u from auth.users
 where id=p_user for share;
 if not found then return false; end if;
 select not_after into s from auth.sessions where id=p_session and user_id=p_user for share;
 if not found then return false; end if;
 at:=clock_timestamp();
 return u.email_confirmed_at is not null and u.is_anonymous=false and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=at)
 and (s.not_after is null or s.not_after>at);
end $$;
revoke all on function customer_private.ci_v2_source_identity_locked(uuid,uuid) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_writer,ci_v2_source_reader;

-- Exactly one fixed source-completion function; CI admin owns function, no new
-- UPDATE/SELECT grants are assigned to a runtime or definer role. Production
-- function ownership and privilege model are still a separate review.
create function customer_private.ci_v2_source_complete(
 uuid,uuid,uuid,uuid,uuid,text,jsonb,bigint,jsonb,text,text,text,text,bigint,bigint,bigint
) returns table(request_id uuid) language plpgsql volatile security definer set search_path='' as $$
begin
 if current_setting('transaction_isolation')<>'read committed' or $6<>'draft_ready' or
    $7->>'status'<>'draft_ready' or $7->>'resultRef' is null or
    not customer_private.ci_v2_source_identity_locked($3,$4) then return; end if;
 return query
with locked as materialized (
 select a.approval_id,a.tenant_id,a.order_id,a.requester,a.session_id,a.input,a.expires_at,g.checked_at,g.expires_at as grant_expires_at,g.core_project_ref,g.core_commit,g.evidence_hash
 from customer_private.jarvis_native_approvals a
 join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id
 join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id
 where current_setting('transaction_isolation')='read committed' and a.tenant_id=$1 and a.order_id=$2 and a.requester=$3 and a.session_id=$4::uuid and a.approval_id=$5
 and a.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft'
 and m.active and m.role='owner'
 and a.approved_at<=clock_timestamp() and a.expires_at>clock_timestamp() and to_timestamp($8::double precision/1000)>clock_timestamp()
 and a.input=$9::jsonb and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=$10 and g.evidence_hash=$11
 and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
 and floor(extract(epoch from a.expires_at)*1000)::bigint=$16::bigint
 and $14::bigint<=$15::bigint and $15::bigint-$14::bigint between 0 and 30000
 and to_timestamp($15::double precision/1000)<=clock_timestamp()
 and to_timestamp($15::double precision/1000)>clock_timestamp()-interval '30 seconds'
 for share of a,o,m,g
), eligible as materialized (
 select * from locked e where e.expires_at>clock_timestamp() and e.grant_expires_at>clock_timestamp()
 and e.checked_at>clock_timestamp()-interval '24 hours'
 and to_timestamp($8::double precision/1000)>clock_timestamp()
 and to_timestamp($15::double precision/1000)>clock_timestamp()-interval '30 seconds'
 and customer_private.ci_v2_source_identity_locked(e.requester,e.session_id)
), receipt as (
 insert into customer_private.jarvis_native_receipts(request_id,approval_id,tenant_id,order_id,status,outcome)
 select $5,e.approval_id,e.tenant_id,e.order_id,$6,$7::jsonb from eligible e
 on conflict do nothing returning jarvis_native_receipts.request_id,jarvis_native_receipts.approval_id,jarvis_native_receipts.tenant_id,jarvis_native_receipts.order_id,jarvis_native_receipts.status,jarvis_native_receipts.outcome
), proof as (
 insert into customer_private.ci_v2_source_provenance(request_id,approval_id,tenant_id,order_id,requester,session_id,result_ref,
 core_project_ref,grant_qualified_commit,grant_evidence_hash,request_sha256,response_sha256,request_issued_ms,verified_ms,protocol_version,
 input_pg_sha256,outcome_pg_sha256)
 select r.request_id,r.approval_id,r.tenant_id,r.order_id,e.requester,e.session_id,(r.outcome->>'resultRef')::uuid,
 e.core_project_ref,e.core_commit,e.evidence_hash,$12,$13,$14,$15,2,
 'sha256:'||encode(sha256(convert_to(e.input::text,'UTF8')),'hex'),
 'sha256:'||encode(sha256(convert_to(r.outcome::text,'UTF8')),'hex')
 from receipt r join eligible e on e.approval_id=r.approval_id and e.tenant_id=r.tenant_id and e.order_id=r.order_id
 returning ci_v2_source_provenance.request_id
) select proof.request_id from proof;
end $$;
revoke all on function customer_private.ci_v2_source_complete(uuid,uuid,uuid,uuid,uuid,text,jsonb,bigint,jsonb,text,text,text,text,bigint,bigint,bigint) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_reader;
grant execute on function customer_private.ci_v2_source_complete(uuid,uuid,uuid,uuid,uuid,text,jsonb,bigint,jsonb,text,text,text,text,bigint,bigint,bigint) to ci_v2_source_writer;

-- Strict original source read: no mission, step, intent, approval or artifact is
-- created here. Caller must already be an authenticated same-session owner.
-- This returns only one original receipt's exact persisted JSONB text bytes and
-- digests; requires current source grant/approval and equality against sidecar.
create function customer_private.ci_v2_source_read(
 p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_approval uuid,p_jwt_exp bigint,
 p_commit text,p_grant text
) returns table(request_id uuid,result_ref uuid,input_bytes bytea,outcome_bytes bytea,input_sha256 text,outcome_sha256 text,
 request_sha256 text,response_sha256 text,grant_qualified_commit text,grant_evidence_hash text)
 language plpgsql volatile security definer set search_path='' as $$
begin
 if current_setting('transaction_isolation')<>'read committed' or
    to_timestamp(p_jwt_exp::double precision/1000)<=clock_timestamp() or
    not customer_private.ci_v2_source_identity_locked(p_user,p_session) then return; end if;
 return query with locked as materialized (
  select a.approval_id,a.input,a.expires_at,g.expires_at as grant_expires_at,g.checked_at,
    r.outcome,p.result_ref,p.input_pg_sha256,p.outcome_pg_sha256,p.request_sha256,p.response_sha256,p.grant_qualified_commit,p.grant_evidence_hash
  from customer_private.jarvis_native_approvals a
  join public.customer_agent_orders o on o.id=a.order_id and o.tenant_id=a.tenant_id
  join public.customer_memberships m on m.tenant_id=a.tenant_id and m.user_id=a.requester
  join customer_private.jarvis_native_capability_grants g on g.tenant_id=a.tenant_id and g.capability_id=a.capability_id
  join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id
  join customer_private.ci_v2_source_provenance p on p.request_id=r.request_id and p.approval_id=a.approval_id and p.tenant_id=a.tenant_id and p.order_id=a.order_id
  where a.tenant_id=p_tenant and a.order_id=p_order and a.approval_id=p_approval and a.requester=p_user and a.session_id=p_session
  and p.requester=p_user and p.session_id=p_session and m.active and m.role='owner'
  and a.protocol_version=2 and p.protocol_version=2 and a.capability_id='landing_page.draft.generate' and a.goal=o.goal and o.status='draft'
  and a.approved_at<=clock_timestamp() and a.expires_at>clock_timestamp() and g.enabled
  and g.core_project_ref='auhccyenplvtcxxjicjg' and p.core_project_ref=g.core_project_ref
  and g.core_commit=p_commit and p.grant_qualified_commit=g.core_commit and g.evidence_hash=p_grant and p.grant_evidence_hash=g.evidence_hash
  and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
  and r.status='draft_ready' and r.request_id=a.approval_id and r.outcome->>'resultRef'=p.result_ref::text
  for share of a,o,m,g,r,p
 ), checked as materialized (
  select e.*,convert_to(e.input::text,'UTF8') as ib,convert_to(e.outcome::text,'UTF8') as ob
  from locked e where e.expires_at>clock_timestamp() and e.grant_expires_at>clock_timestamp()
  and e.checked_at>clock_timestamp()-interval '24 hours' and to_timestamp(p_jwt_exp::double precision/1000)>clock_timestamp()
  and customer_private.ci_v2_source_identity_locked(p_user,p_session)
 ) select e.approval_id,e.result_ref,e.ib,e.ob,e.input_pg_sha256,e.outcome_pg_sha256,e.request_sha256,e.response_sha256,e.grant_qualified_commit,e.grant_evidence_hash
 from checked e where e.input_pg_sha256='sha256:'||encode(sha256(e.ib),'hex') and e.outcome_pg_sha256='sha256:'||encode(sha256(e.ob),'hex');
end $$;
revoke all on function customer_private.ci_v2_source_read(uuid,uuid,uuid,uuid,uuid,bigint,text,text) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_writer;
grant execute on function customer_private.ci_v2_source_read(uuid,uuid,uuid,uuid,uuid,bigint,text,text) to ci_v2_source_reader;
