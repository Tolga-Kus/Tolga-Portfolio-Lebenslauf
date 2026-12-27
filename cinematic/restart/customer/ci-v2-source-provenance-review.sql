-- disposable customer_ci only; no hosted migration, grants or backfill
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create table customer_private.ci_v2_source_provenance (
 request_id uuid primary key references customer_private.jarvis_native_receipts(request_id) on delete restrict,
 approval_id uuid not null unique,
 tenant_id uuid not null,
 order_id uuid not null,
 requester uuid not null,
 session_id uuid not null,
 result_ref uuid not null unique,
 core_project_ref text not null check(core_project_ref='auhccyenplvtcxxjicjg'),
 grant_qualified_commit text not null check(grant_qualified_commit~'^[a-f0-9]{40}$'),
 grant_evidence_hash text not null check(grant_evidence_hash~'^sha256:[a-f0-9]{64}$'),
 request_sha256 text not null check(request_sha256~'^sha256:[a-f0-9]{64}$'),
 response_sha256 text not null check(response_sha256~'^sha256:[a-f0-9]{64}$'),
 request_issued_ms bigint not null,
 verified_ms bigint not null,
 protocol_version smallint not null check(protocol_version=2),
 input_pg_sha256 text not null check(input_pg_sha256~'^sha256:[a-f0-9]{64}$'),
 outcome_pg_sha256 text not null check(outcome_pg_sha256~'^sha256:[a-f0-9]{64}$'),
 check(request_id=approval_id),check(verified_ms-request_issued_ms between 0 and 30000),
 foreign key(approval_id,tenant_id,order_id) references customer_private.jarvis_native_approvals(approval_id,tenant_id,order_id) on delete restrict
);
alter table customer_private.ci_v2_source_provenance enable row level security;
revoke all on customer_private.ci_v2_source_provenance from public,anon,authenticated,customer_worker_runtime;
-- CI fixture owns role and connection. No direct update/delete grants.
