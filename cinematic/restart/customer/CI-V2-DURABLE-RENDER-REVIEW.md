# Durable render review issuer: disposable PostgreSQL candidate only

This review-only SQL and the native/PGlite fixtures never apply to a hosted
database. Exact guard: disposable customer_ci and postgres session_user;
native fixture also requires existing GITHUB_ACTIONS/localhost:5432,
customer_ci/postgres and fixed CI-only password. No production migration,
grant, runtime registration, credentials, route or configuration changes.

## Exact local-review handoff

The synthetic fixtures use the actual factory-owned faithful private
renderer plus local challenge handshake, exact source PostgreSQL JSONB UTF8
bytes, independently read owner/session, approval/result and grant. The
administrator seeds a separate *intent/provenance fixture*, never an
approval: exact descriptor and source/grant bindings derived from that
local proof. This models an independently trusted stage input, not a way
to issue a production intent. Current source approval rows do not prove
their historical Core revision; the administrator's fixture binds it in
the expected descriptor and current grant. A future real independent
source provenance and issuer is still required.

Only the stager can stage a pending review or claim a decided artifact;
only the reviewer can decide/revoke. They have separate no-login runtime
roles, no direct table access, named EXEC only, and neither can write the
trusted intent fixture. New no-login definer role receives specific
source-column SELECT and existing clock-sensitive identity helper EXEC,
scoped policies on source tables, and SELECT/INSERT only where needed on
the five dedicated FORCE RLS fixture tables. It cannot grant permissions,
read Auth rows directly, or update/delete. Prior #206 generic approval
and artifact tables are untouched, and cannot be used to bypass these
operations. Scope GUCs are overwritten per call, not authorization.

The pending stage stores exact raw UTF8 bytes of the six-field local
handshake envelope and digest; descriptor's field order and ASCII scalar
types are checked against #206 and the exact local JS fixed schema.
Reconstruct precisely the defined scalar JSON syntax and compare every
byte, rejecting duplicate keys, alternate key order, whitespace, numeric
scale/lexical variations, extra keys, invalid UTF8 and malformed shape.
Do not canonicalize general JSONB or hash a separately JSON-stringified
source. Source input and outcome are independently hashed as exact
PostgreSQL JSONB text UTF8 and grant evidence compared to the tagged
persisted grant hash. The trusted intent fixture also binds exact
independently reviewed render descriptor (original approval, identity,
result, mission/step, registry, artifact/content hashes, IDs and expiry).

The reviewer must supply exact review digest, random nonce (converted from
64 lower-hex characters back to the original 32 bytes before hashing),
exact fixed five-field decision bytes and digest. Only literal
approve_render or reject_render. DB checks the decision's scope, exact
current source/grant/intent, current owner/session, stage and decision
times, 30-second freshness and actual expiry after taking the review
lock. No raw nonce retained, single immutable review decision row per
review; repeated/conflicting decisions return no successful receipt.

Stager claim locks the exact review and global artifact/version
identity keys, independently checks current source/grant/intent,
revocation and immutable approved decision, validates actual UTF8 HTML
bytes, length and SHA256 against the independently staged descriptor.
Single artifact INSERT with unique review/ID constraints and composite
foreign key to approved decision is the atomic claim; no separate
claim marker or generic approval row. No write can be successful twice.
Any rollback removes that insert. The local review namespace serializes
index collisions via advisory locks before rechecking clock and source.
Artifact and version IDs each have separate globally unique namespaces;
cross-kind ID reuse across separate reviews is not claimed denied.

Revoke uses the same review lock and current authenticated owner/session
independent of source/grant/intent expiry. A prior revocation prevents
decision/claim. A prior claim is not undone; rejection is terminal.
Scoped read returns immutable metadata and hashes, not HTML bytes or
a public URL, only while source remains live. Readback is not a second
claim. If a transaction result is uncertain, use scoped readback rather
than automatically retrying any side effect. Admin test alone reads the
exact persisted bytes.

## Qualification

Local PGlite probe executes the actual existing customer schema, V2
boolean/clock helper and #206 fixture in a fresh disposable in-memory DB,
first proves each database guard rejects, then strips only the guard in
that isolated probe. Actual 121 assertions pass: current faithful
local handshake, immutable source/byte/canonical digest binding, distinct
stager/reviewer SQL privileges and direct denials via SET SESSION
AUTHORIZATION, invalid/duplicate inputs, two-tenant/source binding,
role/helper denial, one-use reviewed decision, atomic exact HTML claim,
rollback, invalid UTF8 despite matching staged digest, ID collision, revoke after grant expiry, read-only receipt and
no legacy approval/artifact records. PGlite is not actual multi-backend
PostgreSQL or native hosted authority.

Native fixture is imported/called once in the existing worker-postgres-ci.mjs
after #206 native fixture, in the mandatory V72 database-rls job. Real
separate temporary login roles with no inherited/admin grants, SET-only
membership, checked actual session_user/current_user, independent connections
and observed pg_blocking_pids, no timing-only race claims. It verifies
one winning stage/decision/claim, rollback of each, both revoke/claim
orderings, separate review collision locks, expiry during the same review
lock, expiry during cross-review version-ID lock where holder rolls back,
actual exact HTML readback and no #206 table changes. It also checks
separate stager/reviewer and existing legacy role denials. Native syntax
is checked locally; actual native PostgreSQL CI must pass before merging.

No production issuer, actual customer job, hosted role/migration, provider,
application upload or durable production storage proven. Remaining work:
least-privilege hosted identity helper and actual independently authenticated
owner/session mapping, verified source provenance and trusted intent creation,
authenticated request origin and CSRF, secure private preview/display,
separately reviewed least-privilege production role credentials, revocation
and grant/membership/session/source mutation serialization protocol. The
review/intent/ID locks here serialize only the fixture's own operations;
concurrent external authority mutations require their own consistent
transaction/locking protocol before production. Exact browser QA must
separately bind the artifact, retention/quota and rollback recovery need
review. Never expose a raw fixture function as a public or customer RPC.

Required Edge functions, hosted migrations, grants, flags, secrets and
configuration changes: none. This is not a migration or activation.
