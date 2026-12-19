-- V86 proposal only: install in the dedicated customer database after disposable tests.
-- A quota slot is an irreversible reservation, not proof of provider execution or a financial charge.
-- Authenticated users can only reserve slots for their own active tenant. No delete or update.
-- Deliberately no service-role key and no new SECURITY DEFINER functions.
create table public.customer_model_quota (
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 quota_day date not null default ((statement_timestamp() at time zone 'UTC')::date),
 slot smallint not null check(slot between 1 and 12),
 reserved_by uuid not null default auth.uid(),
 reserved_at timestamptz not null default statement_timestamp(),
 primary key(tenant_id,quota_day,slot)
);
alter table public.customer_model_quota enable row level security;
revoke all on public.customer_model_quota from public,anon,authenticated;
grant select(tenant_id,quota_day,slot) on public.customer_model_quota to authenticated;
grant insert(tenant_id,slot) on public.customer_model_quota to authenticated;
create policy model_quota_read on public.customer_model_quota for select to authenticated
using (quota_day=(statement_timestamp() at time zone 'UTC')::date
 and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists(select 1 from public.customer_memberships m where m.tenant_id=customer_model_quota.tenant_id and m.user_id=(select auth.uid()) and m.active));
create policy model_quota_reserve on public.customer_model_quota for insert to authenticated
with check (quota_day=(statement_timestamp() at time zone 'UTC')::date
 and reserved_by=(select auth.uid())
 and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists(select 1 from public.customer_memberships m where m.tenant_id=customer_model_quota.tenant_id and m.user_id=(select auth.uid()) and m.active));
