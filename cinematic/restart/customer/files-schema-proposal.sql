-- V73.2 PROPOSAL ONLY: dedicated customer test project, after V72 membership tables.
-- Not applied. No public registration, service key, executable uploads, or owner access.
begin;
create table public.customer_file_nodes (
 id uuid primary key default gen_random_uuid(),
 tenant_id uuid not null references public.customer_tenants(id) on delete cascade,
 parent_id uuid,
 parent_kind text generated always as ('folder'::text) stored,
 kind text not null check (kind in ('folder','document')),
 name text not null check (char_length(name) between 1 and 120 and name=btrim(name) and name not in ('.','..') and name !~ '[[:cntrl:]]' and position('/' in name)=0 and position(chr(92) in name)=0),
 body text,
 created_at timestamptz not null default now(),
 unique (tenant_id,id,kind),
 unique nulls not distinct (tenant_id,parent_id,name),
 foreign key (tenant_id,parent_id,parent_kind) references public.customer_file_nodes(tenant_id,id,kind),
 check (parent_id is distinct from id),
 check ((kind='folder' and body is null) or (kind='document' and body is not null and octet_length(body)<=32768 and name ~* '[.](txt|md|csv)$'))
);
alter table public.customer_file_nodes enable row level security;
revoke all on public.customer_file_nodes from public, anon, authenticated;
grant select on public.customer_file_nodes to authenticated;
grant insert (tenant_id,parent_id,kind,name,body) on public.customer_file_nodes to authenticated;
create policy files_read on public.customer_file_nodes for select to authenticated
using (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_file_nodes.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy files_create on public.customer_file_nodes for insert to authenticated
with check (exists (select 1 from public.customer_memberships m where m.tenant_id=customer_file_nodes.tenant_id and m.user_id=(select auth.uid()) and m.active) and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
-- No UPDATE or DELETE: no reparenting, overwrite, cross-tenant relocation or cyclic nesting.
-- Per-tenant quotas, rate limits and data retention/deletion workflow must be validated before enabling.
commit;
