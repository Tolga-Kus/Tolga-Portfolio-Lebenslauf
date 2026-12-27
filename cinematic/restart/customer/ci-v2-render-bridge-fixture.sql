-- Disposable synthetic bridge only. No hosted mission/roles/approval/HTML.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_v2_bridge_renderer nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private to ci_v2_bridge_renderer;
create table customer_private.ci_v2_bridge_registration (
 intent_id uuid primary key references customer_private.ci_v2_pending_source_intent(intent_id) on delete restrict,
 review_id uuid not null unique,
 review_digest text not null check(review_digest~'^[a-f0-9]{64}$'),
 envelope_bytes bytea not null check(review_digest=encode(sha256(envelope_bytes),'hex')),
 jwt_exp_ms bigint not null check(jwt_exp_ms>0),
 foreign key(intent_id) references customer_private.ci_dreview_intent(id) on delete restrict
);
alter table customer_private.ci_v2_bridge_registration enable row level security;
revoke all on customer_private.ci_v2_bridge_registration from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_writer,ci_v2_source_reader,ci_v2_intent_runtime,ci_dreview_definer,ci_dreview_stager,ci_dreview_reviewer,ci_v2_bridge_renderer;

-- Independent current owner/session read for local challenge and revocation.
-- Does NOT depend on pending source or current grant; revocation stays possible.
create function customer_private.ci_v2_bridge_owner(p_tenant uuid,p_user uuid,p_session uuid,p_jwt_exp bigint)
returns table(tenant_id uuid,user_id uuid,session_id uuid,session_expires_ms bigint)
language plpgsql volatile security definer set search_path='' as $$
declare expiry timestamptz;
begin
 if current_setting('transaction_isolation')<>'read committed' or not customer_private.ci_v2_source_identity_locked(p_user,p_session) then return;end if;
 perform 1 from public.customer_memberships m where m.tenant_id=p_tenant and m.user_id=p_user and m.active and m.role='owner' for share of m;
 if not found or not customer_private.ci_v2_source_identity_locked(p_user,p_session) then return;end if;
 select least(coalesce(s.not_after,'infinity'::timestamptz),to_timestamp(p_jwt_exp::double precision/1000)) into expiry from auth.sessions s where s.id=p_session and s.user_id=p_user;
 if not found or expiry<=clock_timestamp() then return;end if;
 return query select p_tenant,p_user,p_session,floor(extract(epoch from expiry)*1000)::bigint;
end $$;

-- Internal comparison of exact local handshake output with current source.
-- Trust boundary: only independently authenticated trusted renderer may
-- submit it; DB does not hold a signing secret or re-render arbitrary HTML.
create function customer_private.ci_v2_bridge_matches(src record,e jsonb)
returns boolean language plpgsql immutable set search_path='' as $$
declare d jsonb:=e->'descriptor'; b jsonb:=src.binding; k text;
begin
 if e is null or b is null then return false;end if;
 foreach k in array array['tenantId','userId','sessionId','orderId','approvalId','requestId','missionId','stepIndex','resultRef','coreCommit','approvedInputHash'] loop
  if d->k is distinct from b->k then return false;end if;
 end loop;
 return e->>'intentId'=b->>'intentId' and e->>'grantEvidenceHash'=b->>'grantEvidenceHash'
 and e->>'sourceOutcomeHash'=encode(sha256(src.outcome_bytes),'hex')
 and d->>'designSourceCommit'='ec640989e74e46b0e06dba13e61e5758466090fe'
 and d->>'registryReviewCommit'='51c2e885a697e3e7839011328b92d527c852e18c'
 and d->>'registryManifestSha256'='033d8d2c4e1929e493c3ab9143524425f5f6dff0c22dd0e7b1962cd646bcb95d'
 and (d->>'approvalExpiresAt')::bigint=src.approval_expires_ms
 and (d->>'renderApprovalExpiresAt')::bigint<=least(src.session_expires_ms,src.approval_expires_ms,src.grant_expires_ms,src.intent_expires_ms,src.grant_checked_ms+86400000);
end $$;

create function customer_private.ci_v2_bridge_register(
 p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_approval uuid,p_jwt_exp bigint,p_commit text,p_grant text,p_intent uuid,
 p_envelope bytea,p_review_digest text,p_html bytea
) returns boolean language plpgsql volatile security definer set search_path='' as $$
declare e jsonb; d jsonb; src record; saved uuid;
begin
 if current_setting('transaction_isolation')<>'read committed' then return false;end if;
 e:=customer_private.ci_dreview_envelope(p_envelope,p_review_digest);if e is null then return false;end if;
 d:=e->'descriptor';
 select * into src from customer_private.ci_v2_pending_intent_read(p_tenant,p_order,p_user,p_session,p_approval,p_jwt_exp,p_commit,p_grant,p_intent);
 if not found or not customer_private.ci_v2_bridge_matches(src,e) then return false;end if;
 if p_html is null or octet_length(p_html) not between 1 and 2097152 or d->>'byteLength'<>octet_length(p_html)::text or d->>'contentHash'<>encode(sha256(p_html),'hex') then return false;end if;
 begin perform convert_from(p_html,'UTF8');exception when character_not_in_repertoire or untranslatable_character then return false;end;
 if (d->>'renderApprovalExpiresAt')::bigint<=floor(extract(epoch from clock_timestamp())*1000)::bigint then return false;end if;
 -- Atomic original pending mapping → independently renderer-derived expected
 -- descriptor. No OLD stager/reviewer can write either table. No HTML stored.
 insert into customer_private.ci_dreview_intent(id,tenant_id,order_id,user_id,session_id,source_approval_id,expected_descriptor,source_outcome_hash,grant_evidence_hash,expires_at)
 values(p_intent,p_tenant,p_order,p_user,p_session,p_approval,d,e->>'sourceOutcomeHash',e->>'grantEvidenceHash',to_timestamp(src.intent_expires_ms::double precision/1000))
 on conflict do nothing returning id into saved;
 if saved is null then return false;end if;
 insert into customer_private.ci_v2_bridge_registration values(p_intent,(d->>'renderApprovalId')::uuid,p_review_digest,p_envelope,p_jwt_exp);
 return true;
end $$;

-- Old standalone fixture remains unchanged. Bridged intents recheck original
-- source/plan/owner inside EVERY existing durable live check, not just at stage.
-- No direct table grant to old definer: only this fixed internal bridge check.
create function customer_private.ci_v2_bridge_live(e jsonb,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid)
returns boolean language plpgsql volatile security definer set search_path='' as $$
declare m record; src record; d jsonb:=e->'descriptor'; iid uuid:=(e->>'intentId')::uuid;
begin
 select x.* into m from customer_private.ci_v2_bridge_registration x where x.intent_id=iid for share;
 if not found then
  -- Existing standalone synthetic fixture only; a real pending-intent ID
  -- can NEVER bypass bridge registration even if an old admin fixture exists.
  return not exists(select 1 from customer_private.ci_v2_pending_source_intent where intent_id=iid);
 end if;
 if m.review_id<>(d->>'renderApprovalId')::uuid or customer_private.ci_dreview_envelope(m.envelope_bytes,m.review_digest) is distinct from e then return false;end if;
 select * into src from customer_private.ci_v2_pending_intent_read(p_tenant,p_order,p_user,p_session,(d->>'approvalId')::uuid,m.jwt_exp_ms,d->>'coreCommit','sha256:'||(e->>'grantEvidenceHash'),iid);
 return found and customer_private.ci_v2_bridge_matches(src,e);
end $$;
revoke all on function customer_private.ci_v2_bridge_owner(uuid,uuid,uuid,bigint),customer_private.ci_v2_bridge_matches(record,jsonb),customer_private.ci_v2_bridge_register(uuid,uuid,uuid,uuid,uuid,bigint,text,text,uuid,bytea,text,bytea),customer_private.ci_v2_bridge_live(jsonb,uuid,uuid,uuid,uuid) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v2_source_writer,ci_v2_source_reader,ci_v2_intent_runtime,ci_dreview_stager,ci_dreview_reviewer,ci_v2_bridge_renderer;
grant execute on function customer_private.ci_v2_bridge_owner(uuid,uuid,uuid,bigint),customer_private.ci_v2_bridge_register(uuid,uuid,uuid,uuid,uuid,bigint,text,text,uuid,bytea,text,bytea) to ci_v2_bridge_renderer;
grant execute on function customer_private.ci_v2_bridge_live(jsonb,uuid,uuid,uuid,uuid) to ci_dreview_definer;

create or replace function customer_private.ci_dreview_live(e jsonb,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid) returns boolean language plpgsql volatile set search_path='' as $$
declare d jsonb:=e->'descriptor'; now_ms bigint:=floor(extract(epoch from clock_timestamp())*1000)::bigint;expiry_ms bigint:=(d->>'renderApprovalExpiresAt')::bigint;
begin
 if not customer_private.ci_v2_bridge_live(e,p_tenant,p_order,p_user,p_session) then return false;end if;
 if not customer_private.ci_dreview_owner(p_tenant,p_user,p_session) or expiry_ms<=now_ms or expiry_ms>now_ms+300000 then return false;end if;
 return exists(select 1 from customer_private.ci_dreview_intent i
 join customer_private.jarvis_native_approvals a on a.approval_id=i.source_approval_id and a.tenant_id=i.tenant_id and a.order_id=i.order_id and a.requester=i.user_id and a.session_id=i.session_id
 join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id
 join public.customer_agent_orders o on o.id=i.order_id and o.tenant_id=i.tenant_id
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=i.tenant_id and g.capability_id=a.capability_id
 where i.id=(e->>'intentId')::uuid and i.tenant_id=p_tenant and i.order_id=p_order and i.user_id=p_user and i.session_id=p_session
 and i.expected_descriptor=d and i.source_outcome_hash=e->>'sourceOutcomeHash' and i.grant_evidence_hash=e->>'grantEvidenceHash'
 and i.expires_at>clock_timestamp() and expiry_ms<=floor(extract(epoch from i.expires_at)*1000)::bigint
 and a.expires_at>clock_timestamp() and a.approved_at<=clock_timestamp() and a.protocol_version=2
 and a.approval_id=(d->>'approvalId')::uuid and a.capability_id='landing_page.draft.generate'
 and o.status='draft' and o.goal=a.goal and r.status='draft_ready' and r.request_id=a.approval_id
 and r.outcome->>'resultRef'=d->>'resultRef' and r.outcome->>'requestId'=a.approval_id::text and r.outcome->>'approvalId'=a.approval_id::text and r.outcome->>'tenantId'=p_tenant::text and r.outcome->>'orderId'=p_order::text
 and r.outcome->>'status'='draft_ready' and r.outcome->'reviewRequired'='true'::jsonb and r.outcome->'productionReady'='false'::jsonb and r.outcome->'payload'->>'draft_status'='DRAFT_ONLY'
 and d->>'approvedInputHash'=encode(sha256(convert_to(a.input::text,'UTF8')),'hex') and e->>'sourceOutcomeHash'=encode(sha256(convert_to(r.outcome::text,'UTF8')),'hex')
 and d->>'approvalExpiresAt'=floor(extract(epoch from a.expires_at)*1000)::bigint::text and expiry_ms<=floor(extract(epoch from a.expires_at)*1000)::bigint
 and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=d->>'coreCommit' and g.evidence_hash='sha256:'||(e->>'grantEvidenceHash')
 and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
 and expiry_ms<=floor(extract(epoch from g.expires_at)*1000)::bigint and expiry_ms<=floor(extract(epoch from (g.checked_at+interval '24 hours'))*1000)::bigint);
end $$;
