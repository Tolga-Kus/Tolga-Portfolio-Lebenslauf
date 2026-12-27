-- Customer-only schema proposal; not applied to any hosted database.
begin;
create table public.customer_tenants (
 id uuid primary key default gen_random_uuid(),
 name text not null check (char_length(name) between 1 and 150)
);
create table public.customer_memberships (
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('owner','member')),
 active boolean not null default true,
 primary key (tenant_id,user_id)
);
alter table public.customer_tenants enable row level security;
alter table public.customer_memberships enable row level security;
revoke all on public.customer_tenants, public.customer_memberships from public, anon, authenticated;
grant select on public.customer_memberships to authenticated;
create policy customer_membership_self_read on public.customer_memberships for select to authenticated
 using (user_id = (select auth.uid()) and active and coalesce((select auth.jwt()->>'is_anonymous'),'true') = 'false');
commit;
