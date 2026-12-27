-- V73 PROPOSAL ONLY: run only in a dedicated test customer project after V72 membership schema.
-- Not a generated/applied migration. No access to owner project.
begin;
create table public.customer_workspace_items (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 kind text not null check (kind in ('project','task','folder')),
 title text not null check (char_length(btrim(title)) between 1 and 150),
 status text not null default 'open' check (status in ('open','doing','done')),
 created_at timestamptz not null default now()
);
create index customer_workspace_tenant_created on public.customer_workspace_items(tenant_id,created_at desc,id desc);
alter table public.customer_workspace_items enable row level security;
revoke all on public.customer_workspace_items from public, anon, authenticated;
grant select on public.customer_workspace_items to authenticated;
grant insert (tenant_id,kind,title,status) on public.customer_workspace_items to authenticated;
grant update (status) on public.customer_workspace_items to authenticated;
create policy workspace_read on public.customer_workspace_items for select to authenticated
using (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_workspace_items.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy workspace_create on public.customer_workspace_items for insert to authenticated
with check (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_workspace_items.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy workspace_status on public.customer_workspace_items for update to authenticated
using (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_workspace_items.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false')
with check (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_workspace_items.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
commit;
