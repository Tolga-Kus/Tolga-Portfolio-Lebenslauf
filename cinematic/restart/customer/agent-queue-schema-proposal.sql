-- V85 schema candidate. Apply only to the separate customer project after disposable DB checks.
-- Durable advisory drafts only. No public execution, approval-to-spend or worker access.
-- Transaction ownership belongs to the caller; in CI this file is rolled back.
create table public.customer_agent_orders (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 slot smallint not null check (slot between 1 and 100),
 created_by uuid not null default auth.uid(),
 domain text not null check (domain in ('logistics','office','sales','commerce','coding','automation','marketing','quality')),
 goal text not null check (char_length(goal) between 1 and 1500 and char_length(btrim(goal))>0),
 status text not null default 'draft' check (status in ('draft','cancelled')),
 created_at timestamptz not null default now(),
 unique (tenant_id,slot)
);
create index customer_agent_orders_tenant_created on public.customer_agent_orders(tenant_id,created_at desc,id desc);
alter table public.customer_agent_orders enable row level security;
revoke all on public.customer_agent_orders from public, anon, authenticated;
grant select on public.customer_agent_orders to authenticated;
grant insert (tenant_id,slot,domain,goal) on public.customer_agent_orders to authenticated;
grant update (status) on public.customer_agent_orders to authenticated;
grant delete on public.customer_agent_orders to authenticated;
create policy agent_orders_read on public.customer_agent_orders for select to authenticated
using (coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists (select 1 from public.customer_memberships m where m.tenant_id=customer_agent_orders.tenant_id and m.user_id=(select auth.uid()) and m.active));
create policy agent_orders_create on public.customer_agent_orders for insert to authenticated
with check (status='draft' and created_by=(select auth.uid())
 and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists (select 1 from public.customer_memberships m where m.tenant_id=customer_agent_orders.tenant_id and m.user_id=(select auth.uid()) and m.active));
create policy agent_orders_cancel on public.customer_agent_orders for update to authenticated
using (status='draft' and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists (select 1 from public.customer_memberships m where m.tenant_id=customer_agent_orders.tenant_id and m.user_id=(select auth.uid()) and m.active and (m.role='owner' or customer_agent_orders.created_by=m.user_id)))
with check (status='cancelled' and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists (select 1 from public.customer_memberships m where m.tenant_id=customer_agent_orders.tenant_id and m.user_id=(select auth.uid()) and m.active and (m.role='owner' or customer_agent_orders.created_by=m.user_id)));
create policy agent_orders_delete_cancelled on public.customer_agent_orders for delete to authenticated
using (status='cancelled' and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false'
 and (select customer_private.current_session_active())
 and exists (select 1 from public.customer_memberships m where m.tenant_id=customer_agent_orders.tenant_id and m.user_id=(select auth.uid()) and m.active and (m.role='owner' or customer_agent_orders.created_by=m.user_id)));
