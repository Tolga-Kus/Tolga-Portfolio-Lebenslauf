-- V94 schema proposal, dedicated customer DB only. Not a hosted migration.
-- Persistent signed-exchange receipts; no browser access, no delete/update authority.
-- A trusted backend must register the exact approval and recheck session/membership
-- before each exchange. No autonomous execution or provider billing.
create table customer_private.jarvis_native_approvals (
 approval_id uuid primary key,
 tenant_id uuid not null,
 order_id uuid not null,
 requester uuid not null,
 session_id uuid not null,
 capability_id text not null check(capability_id='landing_page.draft.generate'),
 goal text not null check(char_length(goal) between 1 and 1500),
 slot smallint not null default 1 check(slot between 1 and 12),
 input jsonb not null default '{}'::jsonb check(jsonb_typeof(input)='object' and octet_length(input::text)<=16384),
 approved_at timestamptz not null default statement_timestamp(),
 expires_at timestamptz not null,
 check(expires_at>approved_at and expires_at<=approved_at+interval '10 minutes'),
 unique(approval_id,tenant_id,order_id),
 unique(tenant_id,order_id,slot),
 foreign key(tenant_id,order_id) references public.customer_agent_orders(tenant_id,id) on delete restrict
);
create table customer_private.jarvis_native_receipts (
 request_id uuid primary key,
 approval_id uuid not null unique,
 tenant_id uuid not null,
 order_id uuid not null,
 status text not null check(status in ('needs_input','draft_ready')),
 outcome jsonb not null check(jsonb_typeof(outcome)='object' and octet_length(outcome::text)<=65536),
 received_at timestamptz not null default statement_timestamp(),
 foreign key(approval_id,tenant_id,order_id) references customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id) on delete restrict,
 check(coalesce(outcome->>'requestId'=request_id::text,false)),
 check(coalesce(outcome->>'approvalId'=approval_id::text,false)),
 check(coalesce(outcome->>'tenantId'=tenant_id::text,false)),
 check(coalesce(outcome->>'orderId'=order_id::text,false)),
 check(coalesce(outcome->>'status'=status,false)),
 check(case when status='draft_ready' then coalesce(outcome->>'productionReady'='false' and outcome->>'reviewRequired'='true' and outcome->'payload'->>'draft_status'='DRAFT_ONLY',false)
 else coalesce(jsonb_typeof(outcome->'questions')='array',false) end)
);
create index jarvis_native_receipts_order on customer_private.jarvis_native_receipts(tenant_id,order_id,received_at);
alter table customer_private.jarvis_native_approvals enable row level security;
alter table customer_private.jarvis_native_receipts enable row level security;
revoke all on customer_private.jarvis_native_approvals,customer_private.jarvis_native_receipts from public,anon,authenticated,customer_worker_runtime;
-- Dedicated runtime privileges are a separate V95 proposal. No browser grants.
