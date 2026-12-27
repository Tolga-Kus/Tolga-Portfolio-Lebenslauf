# Durable Customer V3 consumer reservation review (disposable only)

Exact base #214 head 5c0346e60ba7c8e8c93726c32845358dad595113.
Existing review verifier blob 80f3c1208b7b1f1538dbf1360c136a6d31ee1b80.
Core #944 protocol remains unchanged. This is a separate **consumer** journal,
not the Core producer journal, V2 receipt, hosted migration or role.

Required production server functions/migrations: none for this patch.
No active gateway import, flags, hosted roles, production data, deploy, jobs,
renderer, publication or authority. The new SQL is guarded to disposable
customer_ci postgres only; native qualification additionally requires exact
localhost CI connection and restricted runtime login. PGlite deliberately
tests the guard fails and strips it only inside a temporary private DB.

## Contract

V3 durable review is a separate default-disabled factory and requires a
trusted committed-reservation port. No in-memory registry is allocated or
used in this mode. The original local review factory retains its separate
bounded semantics. Existing V2 implementation remains byte unchanged.

Validate canonical signed request and signed response (distinct HMAC domains),
then obtain the first independent Customer authority + Core linkage snapshot.
Compare its independently constructed proof to the exact received proof.
Reserve a hash-only record in the durable store before the second independent
read. The record binds domain-separated request/link UUID hashes, exact
request and response byte hashes, private authority and link snapshot
digests, issued time and source expiry. No raw UUIDs, owner or session IDs,
mission identity, signed wire bytes, keys or source content are persisted by
this journal. Hash-only storage is not a claim of anonymization.

The port must return the exact committed reservation; never use a query
callback returning before COMMIT or a query retry wrapper. Null, missing,
exception, mismatching result, clock change, or uncertain commit => deny;
no fallback and no automatic retry. If commit succeeded but its acknowledgment
was lost, a fresh consumer/process still cannot use the same request, link or
wire. If the DB really rolled back, no record exists; this code never retries
or grants success for that ambiguous attempt. A separate caller must not
automatically resubmit it. When second source read differs (including private
identity or grant digest), deny and leave the committed reservation consumed.
Successful review remains linked_scope_review, no effect, no release proof,
no production authority. Do not equate durable reservation with real job
approval or verified result publication.

DB uses separate request/link/wire uniqueness, strict hash format, database
clock/window after lock wait, bounded 1024 records (no eviction, including
expired reservations), and read-committed only. A table-level SHARE ROW
EXCLUSIVE lock serializes writers and final capacity decisions. Runtime gets
EXEC only, no direct insert/read/update/delete or access to existing V2 roles.
SQL definer is disposable admin-owned; actual hosted no-login dedicated
definer and authenticated principal linkage must be reviewed separately.
Runtime port can reserve only in the independently qualified trusted caller;
the disposable role itself is not a wire signature verifier. Neither the
proof snapshot reads nor this DB transaction establish global atomic
cross-project Auth revocation.

## Verification

- `node --test cinematic/restart/customer/jarvis-v3-linked-reply-review.test.mjs`
  includes exact pinned Core-produced wire signatures, strict local V3 tests,
  and durable reservation order with independent snapshots.
- `node cinematic/restart/customer/ci-v3-consumer-reservation.pglite.mjs`
  uses a disposable, actual persistent PostgreSQL-compatible directory
  (closes and opens again), restricted EXEC, duplicate request/link, exact
  hash bind, altered authority, lost acknowledgement, stale/future expiry,
  denied roles, capacity and no eviction. PGlite cannot prove native
  multi-backend lock ordering.
- Added native `worker-postgres-ci.mjs` hook runs after existing #213
  synthetic bridge fixture. It uses actual independent restricted login
  and observed `pg_blocking_pids` for duplicate request/link/response,
  rollback, distinct concurrent final-slot claims, full capacity and
  denial. Prepared and syntax checked, not native-executed locally.

Before real integration: independent trusted immutable Customer→Core
principal/mission link and least-privilege hosted identity, durable consumer
and producer registration/lifecycle, explicit no-retry handling, capacity
and safe retention policy, origin/CSRF, independently attested deployed
release, and authorized real native execution/readback. No actual hosted
authority is created or asserted by this patch.
