-- V108 proposal, disposable CI only until reviewed. Dedicated NOLOGIN role.
create role customer_product_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
create table customer_private.product_packages (
 tenant_id uuid not null references public.customer_tenants(id) on delete restrict,
 product_id text not null check(product_id='DEU-20261214-LOG-01'),
 version text not null check(version='1.0'),
 channel text not null check(channel='shopify'),
 idempotency_key text not null check(idempotency_key ~ '^[a-f0-9]{64}$'),
 archive_sha256 text not null check(archive_sha256 ~ '^[a-f0-9]{64}$'),
 manifest_sha256 text not null check(manifest_sha256 ~ '^[a-f0-9]{64}$'),
 archive bytea not null check(octet_length(archive) between 1 and 2097152),
 created_by uuid not null,
 created_at timestamptz not null default statement_timestamp(),
 primary key(tenant_id,product_id,version,channel),
 unique(tenant_id,idempotency_key),
 check(encode(sha256(archive),'hex')=archive_sha256)
);
alter table customer_private.product_packages enable row level security;
revoke all on customer_private.product_packages from public,anon,authenticated;
grant usage on schema customer_private,public,auth to customer_product_runtime;
grant select(id,email_confirmed_at,is_anonymous,deleted_at,banned_until) on auth.users to customer_product_runtime;
grant select(id,user_id,not_after) on auth.sessions to customer_product_runtime;
grant select(tenant_id,user_id,role,active) on public.customer_memberships to customer_product_runtime;
create policy product_runtime_user_read on auth.users for select to customer_product_runtime using (true);
create policy product_runtime_session_read on auth.sessions for select to customer_product_runtime using (true);
create policy product_runtime_membership_read on public.customer_memberships for select to customer_product_runtime using (true);
grant select on customer_private.product_packages to customer_product_runtime;
grant insert(tenant_id,product_id,version,channel,idempotency_key,archive_sha256,manifest_sha256,archive,created_by) on customer_private.product_packages to customer_product_runtime;
create policy product_runtime_read on customer_private.product_packages for select to customer_product_runtime using (true);
create policy product_runtime_insert on customer_private.product_packages for insert to customer_product_runtime with check (true);
-- Trusted server role only; API must enforce tenant, current owner and live session.
-- Fixed one-template pilot: at most one immutable package per tenant. No UPDATE/DELETE,
-- no provider operations, no login provisioned, no grants to existing runtimes.
