#!/usr/bin/env bash
# #671 CI ONLY: applies the customer schema/role proposals as the NON-superuser
# `postgres` role on the real Supabase Postgres image, the way an operator would
# in the hosted SQL editor. Vanilla-Postgres CI runs as superuser and hides
# privilege problems, e.g. "grant usage on schema auth" is silently ineffective
# on Supabase ("WARNING: no privileges were granted"). Any WARNING fails here.
# Disposable container only; never point this at a hosted database.
set -euo pipefail
IMAGE="${SUPABASE_PG_IMAGE:-public.ecr.aws/supabase/postgres:17.6.1.106}"
NAME="customer-role-ci-$$"
DIR="$(cd "$(dirname "$0")" && pwd)"
PASS="ci-only-not-a-real-secret"
cleanup() { docker rm -f "$NAME" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$NAME" -e POSTGRES_PASSWORD="$PASS" "$IMAGE" >/dev/null
for _ in $(seq 1 90); do docker exec "$NAME" pg_isready -U postgres -h localhost >/dev/null 2>&1 && break; sleep 1; done
sleep 2
admin() { docker exec -i "$NAME" psql -U supabase_admin -h localhost -d postgres -X -q -t -A -v ON_ERROR_STOP=1; }
as_postgres() { docker exec -i -e PGPASSWORD="$PASS" "$NAME" psql -U postgres -h localhost -d postgres -X -q -t -A -v ON_ERROR_STOP=1; }

# Guard the precondition this job exists for: postgres is not superuser and has
# USAGE on schema auth without grant option (as on hosted Supabase).
[ "$(echo "select rolsuper from pg_roles where rolname='postgres'" | admin)" = "f" ] || { echo "postgres must not be superuser"; exit 1; }
[ "$(echo "select has_schema_privilege('postgres','auth','USAGE WITH GRANT OPTION')" | admin)" = "f" ] || { echo "unexpected auth grant option"; exit 1; }

# Minimal GoTrue shape (columns/table the proposals reference), owned by supabase_auth_admin
# with the hosted ACL for postgres (SELECT WITH GRANT OPTION, other DML without), RLS on.
admin <<'SQL'
set role supabase_auth_admin;
alter table auth.users add column if not exists email_confirmed_at timestamptz,
  add column if not exists is_anonymous boolean not null default false,
  add column if not exists deleted_at timestamptz, add column if not exists banned_until timestamptz;
create table if not exists auth.sessions(id uuid primary key, user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now(), updated_at timestamptz, not_after timestamptz);
create or replace function auth.jwt() returns jsonb language sql stable as $f$
  select coalesce(nullif(current_setting('request.jwt.claim', true), ''), nullif(current_setting('request.jwt.claims', true), ''))::jsonb $f$;
grant execute on function auth.jwt() to postgres, anon, authenticated, service_role;
alter table auth.users enable row level security;
alter table auth.sessions enable row level security;
revoke all on auth.sessions from postgres;
grant select on auth.users, auth.sessions to postgres with grant option;
grant insert, update, delete, truncate, references, trigger on auth.users, auth.sessions to postgres;
SQL

apply() {
  local file="$1" err
  err="$(as_postgres < "$DIR/$file" 2>&1 >/dev/null)" || { echo "FAIL $file"; echo "$err"; exit 1; }
  if grep -qE "WARNING|no privileges were granted" <<<"$err"; then echo "FAIL $file emits warnings:"; echo "$err"; exit 1; fi
  echo "OK   $file"
}
for f in account-schema-proposal.sql workspace-schema-proposal.sql files-schema-proposal.sql comms-schema-proposal.sql \
  pilot-session-capacity.sql runtime-session-identity-proposal.sql agent-queue-schema-proposal.sql \
  worker-storage-schema-proposal.sql worker-role-schema-proposal.sql jarvis-native-receipts-schema-proposal.sql \
  jarvis-native-role-schema-proposal.sql jarvis-native-runtime-schema-proposal.sql product-registry-schema-proposal.sql \
  jarvis-v2-protocol-schema-proposal.sql; do apply "$f"; done

# Detector self-test: the old pattern must still be caught.
selftest="$(echo "create role customer_ci_detector nologin; grant usage on schema auth to customer_ci_detector; drop role customer_ci_detector;" | as_postgres 2>&1 || true)"
grep -q "no privileges were granted" <<<"$selftest" || { echo "FAIL detector self-test"; exit 1; }
echo "OK   detector catches 'grant usage on schema auth'"

U=11111111-1111-4111-8111-111111111111 S=22222222-2222-4222-8222-222222222222 X=33333333-3333-4333-8333-333333333333
echo "insert into auth.users(id,email_confirmed_at) values('$U',now()); insert into auth.sessions(id,user_id) values('$S','$U');" | admin
for role in customer_worker_runtime customer_jarvis_runtime customer_product_runtime; do
  got="$(admin <<SQL
select has_schema_privilege('$role','auth','USAGE')::text||','||
  has_function_privilege('$role','customer_private.runtime_session_identity(uuid,uuid)','EXECUTE')::text;
begin; set local role $role;
select count(*) from customer_private.runtime_session_identity('$U','$S');
select count(*) from customer_private.runtime_session_identity('$U','$X');
select count(*) from customer_private.runtime_session_identity('$X','$S');
rollback;
SQL
)"
  [ "$(tr '\n' ' ' <<<"$got")" = "false,true 1 0 0 " ] || { echo "FAIL $role: $got"; exit 1; }
  echo "OK   $role: no auth schema access; exact (user,session) lookup 1/0/0"
done
for role in anon authenticated; do
  [ "$(echo "select has_function_privilege('$role','customer_private.runtime_session_identity(uuid,uuid)','EXECUTE')" | admin)" = "f" ] || { echo "FAIL $role can execute identity function"; exit 1; }
done
echo "OK   anon/authenticated cannot execute identity function"
echo "Supabase role CI PASS"
