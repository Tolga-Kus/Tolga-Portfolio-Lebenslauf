-- V73.4 PROPOSAL ONLY: dedicated customer test project, after V72 membership tables.
begin;
create table public.customer_comms_records (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 kind text not null check (kind in ('draft','contact','appointment','request')),
 title text not null check (char_length(btrim(title)) between 1 and 150 and title !~ '[[:cntrl:]]'),
 recipient text check (recipient is null or (char_length(recipient)<=254 and recipient ~ '^[^[:space:]@<>]+@[^[:space:]@<>]+[.][^[:space:]@<>]+$')),
 details text not null default '' check (char_length(details)<=4000),
 day date check (day is null or day between date '2000-01-01' and date '2099-12-31'),
 created_at timestamptz not null default now(),
 check ((kind='appointment')=(day is not null)),
 check (kind<>'draft' or recipient is not null),
 check (kind in ('draft','contact') or recipient is null)
);
create index customer_comms_tenant_created on public.customer_comms_records(tenant_id,created_at desc,id desc);
alter table public.customer_comms_records enable row level security;
revoke all on public.customer_comms_records from public, anon, authenticated;
grant select on public.customer_comms_records to authenticated;
grant insert (tenant_id,kind,title,recipient,details,day) on public.customer_comms_records to authenticated;
create policy comms_read on public.customer_comms_records for select to authenticated
using (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_comms_records.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy comms_create on public.customer_comms_records for insert to authenticated
with check (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_comms_records.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
-- Shared within one tenant. No external send, booking, update or delete.
-- Require quotas, retention/deletion workflow and actual RLS tests before activation.
commit;
