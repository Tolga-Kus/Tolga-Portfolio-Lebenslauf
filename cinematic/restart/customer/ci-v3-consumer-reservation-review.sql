-- Disposable consumer replay test fixture, NOT hosted DDL/migration.
do $$ begin
 if current_database() <> 'customer_ci' or session_user <> 'postgres' then
  raise exception 'Disposable customer_ci required';
 end if;
end $$;
create role ci_v3_consumer_runtime nologin nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;
grant usage on schema customer_private to ci_v3_consumer_runtime;
create table customer_private.ci_v3_consumer_reservations(
 request_key text primary key check(request_key~'^sha256:[a-f0-9]{64}$'),
 link_key text not null unique check(link_key~'^sha256:[a-f0-9]{64}$'),
 request_hash text not null unique check(request_hash~'^sha256:[a-f0-9]{64}$'),
 response_hash text not null unique check(response_hash~'^sha256:[a-f0-9]{64}$'),
 authority_digest text not null check(authority_digest~'^sha256:[a-f0-9]{64}$'),
 link_digest text not null check(link_digest~'^sha256:[a-f0-9]{64}$'),
 issued_ms bigint not null check(issued_ms>0),
 source_expires_ms bigint not null check(source_expires_ms>issued_ms),
 reserved_at timestamptz not null default clock_timestamp()
);
alter table customer_private.ci_v3_consumer_reservations enable row level security;
revoke all on customer_private.ci_v3_consumer_reservations from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime,ci_v3_consumer_runtime;
-- Serializes every writer and capacity decision. No purge/eviction/replay
-- read API. The protected table is hash-only; no user/session/mission/link ID,
-- request/reply bytes, secrets or raw provenance. This definer is disposable
-- admin-owned only, not a production authority or hosted role proposal.
create function customer_private.ci_v3_consumer_reserve(
 p_request_key text,p_link_key text,p_request_hash text,p_response_hash text,
 p_authority_digest text,p_link_digest text,p_issued_ms bigint,p_source_expires_ms bigint
) returns table(request_key text,link_key text,request_hash text,response_hash text,authority_digest text,link_digest text,issued_ms bigint,source_expires_ms bigint)
 language plpgsql volatile security definer set search_path='' as $$
declare at_ms bigint;
begin
 if current_setting('transaction_isolation')<>'read committed' then return; end if;
 if p_request_key is null or p_link_key is null or p_request_hash is null or p_response_hash is null or p_authority_digest is null or p_link_digest is null
 or p_issued_ms is null or p_source_expires_ms is null
 or not (p_request_key~'^sha256:[a-f0-9]{64}$' and p_link_key~'^sha256:[a-f0-9]{64}$'
 and p_request_hash~'^sha256:[a-f0-9]{64}$' and p_response_hash~'^sha256:[a-f0-9]{64}$'
 and p_authority_digest~'^sha256:[a-f0-9]{64}$' and p_link_digest~'^sha256:[a-f0-9]{64}$') then return; end if;
 lock table customer_private.ci_v3_consumer_reservations in share row exclusive mode;
 at_ms:=floor(extract(epoch from clock_timestamp())*1000)::bigint;
 if p_issued_ms<=0 or p_issued_ms>at_ms or p_issued_ms<at_ms-30000 or p_source_expires_ms<=at_ms or p_source_expires_ms>at_ms+600000 then return; end if;
 if (select count(*) from customer_private.ci_v3_consumer_reservations)>=1024 then return; end if;
 return query insert into customer_private.ci_v3_consumer_reservations(request_key,link_key,request_hash,response_hash,authority_digest,link_digest,issued_ms,source_expires_ms)
 values(p_request_key,p_link_key,p_request_hash,p_response_hash,p_authority_digest,p_link_digest,p_issued_ms,p_source_expires_ms)
 on conflict do nothing returning ci_v3_consumer_reservations.request_key,ci_v3_consumer_reservations.link_key,ci_v3_consumer_reservations.request_hash,ci_v3_consumer_reservations.response_hash,ci_v3_consumer_reservations.authority_digest,ci_v3_consumer_reservations.link_digest,ci_v3_consumer_reservations.issued_ms,ci_v3_consumer_reservations.source_expires_ms;
end $$;
revoke all on function customer_private.ci_v3_consumer_reserve(text,text,text,text,text,text,bigint,bigint) from public,anon,authenticated,customer_worker_runtime,customer_jarvis_runtime;
grant execute on function customer_private.ci_v3_consumer_reserve(text,text,text,text,text,text,bigint,bigint) to ci_v3_consumer_runtime;
