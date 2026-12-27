-- REVIEW / DISPOSABLE CI ONLY. Never apply to hosted data.
-- Requires existing customer schema, V2 protocol column and boolean identity.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_artifact_definer nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create role ci_artifact_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private,public to ci_artifact_definer;
grant usage on schema customer_private to ci_artifact_runtime;
-- Review-only clock-sensitive counterpart of existing boolean helper.
-- Exact same owner/session predicate, no row projection; CI postgres owns it.
-- Future hosted no-login owner needs independently reviewed least privilege.
create function customer_private.ci_artifact_identity_now(p_user uuid,p_session uuid)
returns boolean language sql volatile security definer set search_path='' as $$
 select exists(select 1 from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=p_user and s.id=p_session and u.email_confirmed_at is not null
 and not u.is_anonymous and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and (s.not_after is null or s.not_after>clock_timestamp()))
$$;
revoke all on function customer_private.ci_artifact_identity_now(uuid,uuid) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_artifact_runtime;
grant execute on function customer_private.ci_artifact_identity_now(uuid,uuid) to ci_artifact_definer;
-- Scope GUCs are set by each definer operation, not a caller authority.
-- Runtime has no table access, no membership of definer; all SQL fixed.
grant select(tenant_id,user_id,role,active) on public.customer_memberships to ci_artifact_definer;
grant select(id,tenant_id,status,goal) on public.customer_agent_orders to ci_artifact_definer;
grant select(approval_id,tenant_id,order_id,requester,session_id,capability_id,goal,input,approved_at,expires_at,protocol_version) on customer_private.jarvis_native_approvals to ci_artifact_definer;
grant select(request_id,approval_id,tenant_id,order_id,status,outcome) on customer_private.jarvis_native_receipts to ci_artifact_definer;
grant select(tenant_id,capability_id,core_project_ref,core_commit,checked_at,expires_at,enabled) on customer_private.jarvis_native_capability_grants to ci_artifact_definer;
create policy ci_artifact_member on public.customer_memberships for select to ci_artifact_definer using (tenant_id::text=current_setting('ci_artifact.tenant',true) and user_id::text=current_setting('ci_artifact.user',true));
create policy ci_artifact_order on public.customer_agent_orders for select to ci_artifact_definer using (tenant_id::text=current_setting('ci_artifact.tenant',true) and id::text=current_setting('ci_artifact.order',true));
create policy ci_artifact_source on customer_private.jarvis_native_approvals for select to ci_artifact_definer using (tenant_id::text=current_setting('ci_artifact.tenant',true) and order_id::text=current_setting('ci_artifact.order',true) and requester::text=current_setting('ci_artifact.user',true) and session_id::text=current_setting('ci_artifact.session',true));
create policy ci_artifact_receipt on customer_private.jarvis_native_receipts for select to ci_artifact_definer using (tenant_id::text=current_setting('ci_artifact.tenant',true) and order_id::text=current_setting('ci_artifact.order',true));
create policy ci_artifact_grant on customer_private.jarvis_native_capability_grants for select to ci_artifact_definer using (tenant_id::text=current_setting('ci_artifact.tenant',true));
create table customer_private.ci_render_approval (
 id uuid primary key,
 tenant_id uuid not null,
 order_id uuid not null,
 user_id uuid not null,
 session_id uuid not null,
 source_approval_id uuid not null,
 expected jsonb not null,
 expires_at timestamptz not null,
 foreign key(source_approval_id,tenant_id,order_id) references customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id) on delete restrict,
 foreign key(source_approval_id) references customer_private.jarvis_native_receipts(request_id) on delete restrict,
 unique(id,tenant_id,order_id,user_id,session_id),
 check(id<>source_approval_id),
 check(jsonb_typeof(expected)='object' and octet_length(expected::text)<=8192),
 check(expected ?& array['schemaVersion','tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','stepIndex','capabilityId','resultRef','coreCommit','approvedInputHash','designId','registryVersion','designSourceCommit','registryReviewCommit','registryManifestSha256','renderReceiptHash','artifactId','versionId','version','contentHash','byteLength','mimeType','approvalExpiresAt','renderApprovalExpiresAt'] and expected - array['schemaVersion','tenantId','userId','sessionId','orderId','approvalId','requestId','renderApprovalId','missionId','stepIndex','capabilityId','resultRef','coreCommit','approvedInputHash','designId','registryVersion','designSourceCommit','registryReviewCommit','registryManifestSha256','renderReceiptHash','artifactId','versionId','version','contentHash','byteLength','mimeType','approvalExpiresAt','renderApprovalExpiresAt'] = '{}'::jsonb),
 check(expected->'schemaVersion'='1'::jsonb and expected->'version'='1'::jsonb and expected->>'capabilityId'='landing_page.draft.generate' and expected->>'mimeType'='text/html; charset=utf-8'),
 check(coalesce(expected->>'tenantId'=tenant_id::text and expected->>'orderId'=order_id::text and expected->>'userId'=user_id::text and expected->>'sessionId'=session_id::text and expected->>'approvalId'=source_approval_id::text and expected->>'requestId'=source_approval_id::text and expected->>'renderApprovalId'=id::text,false))
);
create table customer_private.ci_render_revoke (
 id uuid primary key references customer_private.ci_render_approval(id) on delete restrict
);
create table customer_private.ci_html_artifact(
 artifact_id uuid primary key,
 version_id uuid not null unique,
 render_approval_id uuid not null unique,
 tenant_id uuid not null,
 order_id uuid not null,
 user_id uuid not null,
 session_id uuid not null,
 descriptor jsonb not null,
 html bytea not null,
 created_at timestamptz not null default clock_timestamp(),
 foreign key(render_approval_id,tenant_id,order_id,user_id,session_id) references customer_private.ci_render_approval(id,tenant_id,order_id,user_id,session_id) on delete restrict,
 check(artifact_id<>version_id),
 check(octet_length(html) between 1 and 2097152),
 check(coalesce(descriptor->>'mimeType'='text/html; charset=utf-8' and descriptor->>'version'='1' and descriptor->>'artifactId'=artifact_id::text and descriptor->>'versionId'=version_id::text and descriptor->>'byteLength'=octet_length(html)::text and descriptor->>'contentHash'=encode(sha256(html),'hex'),false))
);
alter table customer_private.ci_render_approval enable row level security;
alter table customer_private.ci_render_approval force row level security;
alter table customer_private.ci_render_revoke enable row level security;
alter table customer_private.ci_render_revoke force row level security;
alter table customer_private.ci_html_artifact enable row level security;
alter table customer_private.ci_html_artifact force row level security;
revoke all on customer_private.ci_render_approval,customer_private.ci_render_revoke,customer_private.ci_html_artifact from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_artifact_runtime;
grant select on customer_private.ci_render_approval,customer_private.ci_render_revoke,customer_private.ci_html_artifact to ci_artifact_definer;
grant insert on customer_private.ci_html_artifact to ci_artifact_definer;
create policy ci_render_scope on customer_private.ci_render_approval for select to ci_artifact_definer using(id::text=current_setting('ci_artifact.approval',true) and tenant_id::text=current_setting('ci_artifact.tenant',true) and order_id::text=current_setting('ci_artifact.order',true) and user_id::text=current_setting('ci_artifact.user',true) and session_id::text=current_setting('ci_artifact.session',true));
create policy ci_render_revoked on customer_private.ci_render_revoke for select to ci_artifact_definer using(id::text=current_setting('ci_artifact.approval',true));
create policy ci_artifact_read on customer_private.ci_html_artifact for select to ci_artifact_definer using(render_approval_id::text=current_setting('ci_artifact.approval',true) and tenant_id::text=current_setting('ci_artifact.tenant',true) and order_id::text=current_setting('ci_artifact.order',true) and user_id::text=current_setting('ci_artifact.user',true) and session_id::text=current_setting('ci_artifact.session',true));
create policy ci_artifact_write on customer_private.ci_html_artifact for insert to ci_artifact_definer with check(render_approval_id::text=current_setting('ci_artifact.approval',true) and tenant_id::text=current_setting('ci_artifact.tenant',true) and order_id::text=current_setting('ci_artifact.order',true) and user_id::text=current_setting('ci_artifact.user',true) and session_id::text=current_setting('ci_artifact.session',true));
-- Single canonical metadata read. Separate issuer must independently validate
-- complete renderer descriptor BEFORE seeding approval; this proposal has no
-- authority to issue approvals or register a service.
create function customer_private.ci_artifact_resolve(p_approval uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare result jsonb;
begin
 if current_setting('transaction_isolation')<>'read committed' then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_approval::text,0));
 perform set_config('ci_artifact.approval',coalesce(p_approval::text,''),true),set_config('ci_artifact.tenant',coalesce(p_tenant::text,''),true),set_config('ci_artifact.order',coalesce(p_order::text,''),true),set_config('ci_artifact.user',coalesce(p_user::text,''),true),set_config('ci_artifact.session',coalesce(p_session::text,''),true);
 select x.expected into result from customer_private.ci_render_approval x
 join customer_private.jarvis_native_approvals a on a.approval_id=x.source_approval_id and a.tenant_id=x.tenant_id and a.order_id=x.order_id and a.requester=x.user_id and a.session_id=x.session_id
 join customer_private.jarvis_native_receipts r on r.approval_id=a.approval_id and r.tenant_id=a.tenant_id and r.order_id=a.order_id
 join public.customer_memberships m on m.tenant_id=x.tenant_id and m.user_id=x.user_id
 join public.customer_agent_orders o on o.id=x.order_id and o.tenant_id=x.tenant_id
 join customer_private.jarvis_native_capability_grants g on g.tenant_id=x.tenant_id and g.capability_id=a.capability_id
 where x.id=p_approval and x.tenant_id=p_tenant and x.order_id=p_order and x.user_id=p_user and x.session_id=p_session
 and x.expires_at>clock_timestamp() and a.expires_at>clock_timestamp() and a.approved_at<=clock_timestamp()
 and not exists(select 1 from customer_private.ci_render_revoke z where z.id=x.id)
 and m.active and m.role='owner' and o.status='draft' and o.goal=a.goal and a.protocol_version=2
 and a.capability_id='landing_page.draft.generate' and r.status='draft_ready' and r.request_id=a.approval_id
 and customer_private.ci_artifact_identity_now(p_user,p_session)
 and g.enabled and g.core_project_ref='auhccyenplvtcxxjicjg' and g.core_commit=x.expected->>'coreCommit' and g.checked_at<=clock_timestamp() and g.checked_at>clock_timestamp()-interval '24 hours' and g.expires_at>clock_timestamp()
 and x.expected->>'resultRef'=r.outcome->>'resultRef'
 and x.expected->>'approvedInputHash'=encode(sha256(convert_to(a.input::text,'UTF8')),'hex')
 and x.expected->>'approvalExpiresAt'=floor(extract(epoch from a.expires_at)*1000)::bigint::text
 and x.expected->>'renderApprovalExpiresAt'=floor(extract(epoch from x.expires_at)*1000)::bigint::text;
 return result;
end $$;
alter function customer_private.ci_artifact_resolve(uuid,uuid,uuid,uuid,uuid) owner to ci_artifact_definer;
create function customer_private.ci_artifact_commit(p_approval uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_descriptor jsonb,p_html bytea)
returns jsonb language plpgsql volatile security definer set search_path='' as $$
declare expected jsonb; saved jsonb;
begin
 -- Serialize same approval; revocation writer MUST use same lock. No native
 -- concurrency qualification is implied by disposable single-connection tests.
 if current_setting('transaction_isolation')<>'read committed' then return null; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_approval::text,0));
 expected:=customer_private.ci_artifact_resolve(p_approval,p_tenant,p_order,p_user,p_session);
 if expected is null or p_descriptor is distinct from expected or p_html is null or octet_length(p_html) not between 1 and 2097152 or expected->>'contentHash' is distinct from encode(sha256(p_html),'hex') or expected->>'byteLength' is distinct from octet_length(p_html)::text then return null; end if;
 -- Malformed UTF8 never accepted; use fixed generic rejection.
 begin perform convert_from(p_html,'UTF8'); exception when character_not_in_repertoire or untranslatable_character then return null; end;
 insert into customer_private.ci_html_artifact(artifact_id,version_id,render_approval_id,tenant_id,order_id,user_id,session_id,descriptor,html)
 values((expected->>'artifactId')::uuid,(expected->>'versionId')::uuid,p_approval,p_tenant,p_order,p_user,p_session,expected,p_html)
 on conflict do nothing returning descriptor into saved;
 if saved is not null then return saved; end if;
 -- Conflicting global ID or different bytes is not a successful retry.
 select descriptor into saved from customer_private.ci_html_artifact
 where render_approval_id=p_approval and descriptor=expected and html=p_html;
 return saved;
end $$;
alter function customer_private.ci_artifact_commit(uuid,uuid,uuid,uuid,uuid,jsonb,bytea) owner to ci_artifact_definer;
create function customer_private.ci_artifact_read(p_approval uuid,p_tenant uuid,p_order uuid,p_user uuid,p_session uuid,p_artifact uuid,p_version uuid)
returns table(descriptor jsonb,html bytea) language plpgsql volatile security definer set search_path='' as $$
declare expected jsonb;
begin
 expected:=customer_private.ci_artifact_resolve(p_approval,p_tenant,p_order,p_user,p_session);
 if expected is null then return; end if;
 return query select v.descriptor,v.html from customer_private.ci_html_artifact v where v.artifact_id=p_artifact and v.version_id=p_version and v.render_approval_id=p_approval and v.descriptor=expected;
end $$;
alter function customer_private.ci_artifact_read(uuid,uuid,uuid,uuid,uuid,uuid,uuid) owner to ci_artifact_definer;
revoke all on function customer_private.ci_artifact_resolve(uuid,uuid,uuid,uuid,uuid),customer_private.ci_artifact_commit(uuid,uuid,uuid,uuid,uuid,jsonb,bytea),customer_private.ci_artifact_read(uuid,uuid,uuid,uuid,uuid,uuid,uuid) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime;
grant execute on function customer_private.ci_artifact_resolve(uuid,uuid,uuid,uuid,uuid),customer_private.ci_artifact_commit(uuid,uuid,uuid,uuid,uuid,jsonb,bytea),customer_private.ci_artifact_read(uuid,uuid,uuid,uuid,uuid,uuid,uuid) to ci_artifact_runtime;
