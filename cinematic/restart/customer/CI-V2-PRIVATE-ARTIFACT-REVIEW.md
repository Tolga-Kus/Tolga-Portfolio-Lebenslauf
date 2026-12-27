# Disposable review: immutable private HTML artifact SQL

No hosted schema/grants/runtime/wiring. The SQL refuses non-customer_ci
databases or non-postgres session_user. Test file is a standalone in-memory
PGlite probe; no production DB client. Use reviewed installed PGlite 0.3.14
in a disposable workspace. It deliberately tests both guards reject the
PGlite default template1 database, then strips only those guards in memory.
Uses exact existing account/agent-queue/receipt/runtime/boolean SQL from
customer commit 0f2cd7d0, with minimal Auth fixture and unrelated
current_session_active=false stub (not called by this contract); composite
order identity and V2 protocol columns follow existing repository SQL.
No broad using(true) policies are added.

SQL fixture is **not a migration**. Trusted separate approval issuance/registry
verification not implemented. Synthetic administrator seeds exact descriptor
as immutable approved expectation; source V2 approval and draft_ready receipt
linked via foreign keys, owner/session/order, protocol, input hash, resultRef
and current commit grant checked each resolve. Dedicated no-login definer role
with specific source column SELECT, scoped RLS policies and boolean identity
EXEC only, no Auth table access. Runtime has named function EXEC only, no
table or definer role access. Scope GUCs are overwritten per definer call;
not an identity or external authorization. Fixed parameter operations and
search_path ''. Private bytea row with DB SHA256 and length validation;
artifact/version namespaces each unique, exact replay only, rollback
atomically removes artifact. Separate approval and revocation records.
No update/delete in runtime. No public URL or effect; same approval advisory
lock for resolve/read/commit and synthetic revoker; distinct backend lock
behavior still unqualified. Source approved input hash is deliberately
PostgreSQL JSONB-text SHA256 pilot encoding; cross-language canonical
agreement and renderer binding/receipt verification remain prerequisites.

Executed PGlite 0.3.14 in-memory 64 assertions including foreign scope,
changed descriptor/bytes, malformed approved descriptor, caller-set GUC overwritten, no read before write, exact replay, global
artifact-ID collision (same namespace), wrong version, rollback, revoke,
expired session, second tenant unaffected, actual role privilege errors with
SET SESSION AUTHORIZATION (not just SET ROLE from superuser). No native PG
or multiconnection proof. No provider, storage service, real user or data.
Cross-kind UUID reuse between artifact/version namespaces is not claimed
denied; if globally shared IDs required, add separate namespace/ledger.

## Required actual PostgreSQL qualification before any hosted review

Use existing dedicated disposable customer_ci runner and exact bootstrap.
Run fixture under original guard, create restricted temporary login with
SET-only membership in ci_artifact_runtime (no inherited/admin membership),
connect a real separate client as that login, then SET LOCAL ROLE for each
transaction. Validate actual current_user/session_user, all role bits and
catalog grants/policies, incl service_role BYPASSRLS without table grants;
deny direct source/HTML/identity rows, SET ROLE definer, generic service,
anon/authenticated and legacy worker. Test exact same two-tenant cases as
PGlite probe and same SQL function byte readback; test GUC pre-seeding cannot
change scope, schema/function grants and default PUBLIC privileges.

Distinct real connections, observe blocker/transaction ordering and rollback:
same-approval exact replay and conflicting write, different approval same
artifact ID/version ID collision, revoke-before-write/read and reverse
lock order, rollback/disconnect after commit no automatic retry, session or
grant expiry while blocked. The previous boolean helper uses statement_timestamp. The actual
PGlite delayed-statement regression now returns [true,false] for old/new:
review-only volatile clock_timestamp helper retains the same exact auth
predicate and only dedicated definer EXEC, no raw row grants. Resolve/commit
require READ COMMITTED and resolve checks identity after acquiring the
approval lock. Actual separate backend expiry and MVCC ordering still
must pass native CI; do not infer safety from the sequential test. A production revocation writer and
issuer must themselves be independently authorized and use same lock
protocol; not implemented. Complete separate authenticated owner mapping,
render approval and provenance, private display authorization, browser
sandbox/readback, quotas/retention, production role and stored source
canonicalization review before deployment. No runtime flags.

## Candidate native fixture wiring

`ci-v2-private-artifact-native-fixture.mjs` is imported/called once in the
existing `worker-postgres-ci.mjs` after the current V2 gateway HTTP fixture.
This is the existing mandatory V72 database-rls runner entrypoint; no new
workflow privilege, external dependency, secret or network target. Both
guard exact GITHUB_ACTIONS/localhost:5432/customer_ci/postgres and the same
PG_TEST_MODULE. Native fixture uses a unique synthetic ephemeral login,
SET-only membership and checked actual session_user/current_user; explicit
catalog and negative SQL privilege checks; separate connection barriers
observe pg_blocking_pids, no timing-only race claims. Tests exact replay,
artifact ID unique-index contention, rollback, revoke-first/commit-first,
session expiry while blocked, foreign identity and role denial.
`node --check` passed. Native fixture not executed in this cloud;
the official required gate must run it before accepting SQL. No CI was
started here. Actual production issuer and revoker, cross-language input
canonicalization, owner-only trusted registry binding, roles and grants
remain unreviewed/disabled. The fixture's synthetic admin revocation is
not an application operation.
