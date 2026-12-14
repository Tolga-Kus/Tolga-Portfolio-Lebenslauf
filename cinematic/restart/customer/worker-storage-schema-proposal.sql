-- V88 proposal: private, server-only execution snapshots. No client or worker credentials provisioned.
-- Run only against the dedicated customer database after CI. Existing orders must exist.
alter table public.customer_agent_orders add constraint agent_order_identity unique(tenant_id,id);
create table customer_private.agent_executions (
 id uuid primary key,
 tenant_id uuid not null,
 order_id uuid not null,
 version integer not null check(version between 0 and 4),
 status text not null check(status in ('queued','claimed','running','review_pending','failed','cancelled','uncertain')),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=65536),
 updated_at timestamptz not null default statement_timestamp(),
 unique(tenant_id,order_id),
 foreign key(tenant_id,order_id) references public.customer_agent_orders(tenant_id,id) on delete restrict,
 check(coalesce(snapshot->>'id'=id::text,false)),
 check(coalesce(snapshot->>'tenantId'=tenant_id::text,false)),
 check(coalesce(snapshot->>'orderId'=order_id::text,false)),
 check(coalesce(snapshot->>'version'=version::text,false)),
 check(coalesce(snapshot->>'status'=status,false)),
 check(coalesce(snapshot->>'mode'='local_plan',false)),
 check(coalesce(jsonb_typeof(snapshot->'events')='array',false)),
 check(jsonb_array_length(snapshot->'events')=version+1)
);
create index agent_executions_status on customer_private.agent_executions(status,updated_at);
alter table customer_private.agent_executions enable row level security;
revoke all on customer_private.agent_executions from public,anon,authenticated;
-- No authenticated policy. Only an explicitly provisioned backend may access this relation.
-- One execution per saved order deliberately prevents automatic retries/replays.
