-- V97 candidate: customer project only. No password or enabled login.
-- No grants are seeded; each pilot must first pass independent live qualification.
create role customer_jarvis_login nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant customer_jarvis_runtime to customer_jarvis_login with inherit false, set true;
create table customer_private.jarvis_runtime_identity (
 singleton boolean primary key default true check(singleton),
 project_ref text not null check(project_ref='nflwfylmyhyxsdozkkwy')
);
insert into customer_private.jarvis_runtime_identity(project_ref) values('nflwfylmyhyxsdozkkwy');
create table customer_private.jarvis_native_capability_grants (
 tenant_id uuid not null references public.customer_tenants(id) on delete restrict,
 capability_id text not null check(capability_id='landing_page.draft.generate'),
 core_project_ref text not null check(core_project_ref='auhccyenplvtcxxjicjg'),
 core_commit text not null check(core_commit~'^[a-f0-9]{40}$'),
 evidence_hash text not null check(evidence_hash~'^sha256:[a-f0-9]{64}$'),
 checked_at timestamptz not null,
 expires_at timestamptz not null,
 enabled boolean not null default false,
 primary key(tenant_id,capability_id),
 check(expires_at>checked_at and expires_at<=checked_at+interval '24 hours')
);
alter table customer_private.jarvis_runtime_identity enable row level security;
alter table customer_private.jarvis_native_capability_grants enable row level security;
revoke all on customer_private.jarvis_runtime_identity,customer_private.jarvis_native_capability_grants from public,anon,authenticated,customer_worker_runtime,customer_jarvis_login;
grant select on customer_private.jarvis_runtime_identity,customer_private.jarvis_native_capability_grants to customer_jarvis_runtime;
create policy native_runtime_identity_read on customer_private.jarvis_runtime_identity for select to customer_jarvis_runtime using (true);
create policy native_runtime_grant_read on customer_private.jarvis_native_capability_grants for select to customer_jarvis_runtime using (true);
-- Admin-managed qualification only. Runtime cannot certify itself or extend expiry.
