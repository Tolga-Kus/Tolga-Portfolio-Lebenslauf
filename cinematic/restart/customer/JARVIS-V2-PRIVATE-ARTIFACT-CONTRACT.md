# Private V2 artifact repository — review only

**Not wired, no hosted migration, grants, new capability, storage, execution, or browser proof.**

## Exact current source and boundary

Base customer commit 0f2cd7d06877956d59a41851eb9f4106960fc3c5. The V2 runtime
`jarvis-v2-gateway-runtime.mjs` d1251067 verifies role/project/TLS but its
repository shape labels are not trust evidence. The current isolated
`jarvis-v2-gateway-postgres-fixture.mjs` uses throwing placeholders which
prove only draft receipt exchange. `jarvis-v2-service.mjs` and
`jarvis-v2-authority.mjs` store approved inputs/receipts, not actual HTML.
Existing `worker-storage.mjs` eb2f07a6 is a generic SQL/CAS adapter for
local plans and uses the absent row-returning identity helper. Do not copy
that role/SQL pattern into the new path.

`../design-engine/composer/private-renderer.mjs` c89efeb2 verifies exact
renderer context (tenantKind, tenantId, ownerId, requestId, missionId,
stepIndex), pins reviewed manifest 033d8d2c4e1929e493c3ab9143524425f5f6dff0c22dd0e7b1962cd646bcb95d
and review commit 51c2e885a697e3e7839011328b92d527c852e18c, selects exact
design source, checks bounded HTML/embedded script hashes and gives raw
hex SHA256 of content and renderer receipt. It reports storage:none,
browserQa:not_run, published:false and externalActions:false. The integrity
hash is neither a signature nor authorization. Actual browser qualification
of the exact bytes remains separate. Current renderer excludes some native
full-template assets/forms; this contract does not expand that support.

The two new JS files qualify the same immutable metadata and actual bytes
for future storage INSERT/GET. They require a separate render approval UUID
and expiry distinct from the original draft approval (which binds
requestId=approvalId, approved input and resultRef). The source capability
landing_page.draft.generate grants **no** render or storage rights. For
initial pilot scope, require verified active tenant OWNER, requester/userId
and renderer context ownerId equality (no delegated member access),
same tenant/order/mission/step and exact same verified session. The
registry/schema/hash conventions are fixed explicit raw lower hex, 2 MiB
maximum and UTF-8 MIME. Approved input hash must be derived from an exact
canonical persisted input under a separately reviewed cross-language
canonicalization rule, not from caller headers. Use renderer receipt hash
only after trusted in-process renderer provenance/receipt verification.
The contract deliberately does not implement a renderer adapter or infer
authority. Its metadata receipt hash is an integrity digest, not a durable
write or signature. It compares all fields to independently constructed
expected values, rejects hidden/accessor fields and snapshots bytes before
checking. Trusted callers are not hostile JS proxies. A caller-owned bytes
copy can change later; the database must rehash the actual write bytes.

## Proposed exact hosted design, separate future review

Use one bounded immutable **private PostgreSQL bytea row**, not generic
Storage; no bucket, path, object overwrite or signed URLs. 2 MiB is the
existing renderer limit; initial pilot only one immutable version per
render approval, explicit bounded quotas before rollout. This avoids
cross-service database/Storage atomicity assumptions. If quota/retention
or DB performance is unsuitable, stop and review versioned private storage
separately instead of substituting an unsafe path.

Proposed private tables (names are not deployed):
- `customer_private.jarvis_v2_private_render_approvals`: immutable binding
  with tenant, requester, session, order, original draft approval+resultRef,
  request, mission, step, exact design/provenance, approved input hash,
  reviewed render intent, expiration and separate revocation-only record.
  Reference the existing original approval and receipt with exact compound
  identity. Unique render approval UUID and reviewed idempotency key.
- `customer_private.jarvis_v2_private_html_artifacts`: all validated
  descriptor fields above plus bytea, DB-derived content digest/length,
  fixed MIME and commit timestamp. Unique artifact/version IDs, unique
  render approval ID, same identity foreign key. Version 1 only; no UPDATE,
  overwrite or DELETE in runtime. No HTML bytes in generic events, logs,
  draft receipts or client table projections. Private immutable row and
  commit receipt inserted atomically. Revoked/expired rows are inaccessible;
  separately reviewed retention mechanism only.

Three exact named operations; **no generic SQL port** in repository consumers:
1. `resolve_private_render_binding(render_approval_id, tenant_id, order_id,
   authenticated_user_id, verified_session_id)`: scoped metadata only;
   no body or general lookup. SQL checks live owner membership, draft order,
   existing V2 original approved input, terminal draft_ready receipt and
   approved request / resultRef / exact reviewed design / current core grant;
   independently approved render authorization and both approval expiries.
   Require existing boolean `customer_private.jarvis_v2_identity_current`
   for exact user+session. Caller JWT verified beforehand; its expiry
   checked before and after read. No user/tenant discovery oracle: one
   generic unavailable result for any mismatch.
2. `commit_private_render_artifact(render_approval_id, fixed_identity,
   exact_descriptor, html_bytes)`: repeat every scoped condition inside same
   transaction; recompute octet_length and digest('sha256') server-side,
   verify descriptor equality and MIME/size. Lock scoped render approval
   and revocation boundary using documented lock order. Unique constraint
   rejects global identity collisions and conflicting retry; exact replay
   may return stored metadata only after the same authority and exact byte
   digest/length/descriptor equality proof. No fallback or automatic retry.
   Actual renderer output is supplied only by trusted server runtime, not
   from browser; receipt verification and immutable digests independently
   validated against approval. On uncertain transport outcome after commit,
   report unknown/no retry, reconcile through scoped receipt.
3. `read_private_render_artifact(render_approval_id, artifact_id, version_id,
   tenant_id, order_id, authenticated_user_id, verified_session_id)`: same
   full live checks/expiry/revoke/receipt linkage, exact version; return
   one scoped descriptor+bytea only. Caller revalidates exact expected
   descriptor and bytes and active JWT after await; expiry after read is
   denied. No arbitrary path, signed URL or direct customer role access.
   Intended display is a separately qualified opaque sandbox response
   (no origin/storage/cookies, network, navigation or form privileges);
   no same-origin inline HTML execution.

Dedicated non-login definer owner, fixed search_path='' and fully qualified
objects; exact least-privilege column access to join inputs and EXECUTE on
boolean identity helper only, never broad auth tables. Dedicated login with
SET-only membership in dedicated private-repository runtime (no inheritance,
admin, superuser, bypassrls/replication/create privileges). Runtime has only
EXECUTE on reviewed three functions; no direct SELECT/INSERT/UPDATE/DELETE,
no generic SQL, no blanket permissive using(true). Revoke PUBLIC/default
function EXECUTE and schema visibility appropriately. Tables FORCE RLS;
definer policy restricted to explicitly scoped operations and fixed
columns; user roles, existing V1/V2 generic runtime, worker, service_role
and other callers no privilege. BYPASSRLS alone cannot replace missing
table privileges; verify actual catalog grants/revokes before any deployment.
Do not add generic service role access or reuse app's old broad CI grants.
Exact session identity helper remains a separate reviewed scoped boolean,
not a raw auth.users or sessions row projection. No role activation or
DB connection until independently reviewed production approval.

## Required actual disposable PostgreSQL/browser tests before registration
- Two real sessions, owners A/B, their own independent tenants/orders,
  existing V2 approvals and actual receipts; validate identical metadata
  and independently computed bytea hash/length with exact accepted bytes.
- A cannot discover/read/insert/replay B's binding or artifact IDs; wrong
  session/request/order/approval/renderApproval/mission/step/version/hash,
  verifier role, stale grant/core commit/design manifest, foreign receipt,
  revoked or expired original/separate approval, disabled owner or session
  all denied without leaking existence; B remains unaffected.
- Assert raw role/schema/table/column privileges, PUBLIC EXEC denial, no
  SET ROLE escalation, generic service and worker denial, no Auth row
  access, no generic SQL path to actual bytes. V1 unaffected.
- Distinct actual PostgreSQL backends and observed locks: identical replay,
  conflicting byte/version replay, global UUID collision, revoke-before-
  commit, revoke-vs-read, expired session mid-flight, rollback, disconnect
  after commit; actual outcome receipt is sole reconciliation proof.
- Verify bytes never present in ordinary draft history, logs, generic
  jobs or artifacts; exact scoped browser response with CSP/sandbox,
  viewport and actual runtime/image/font qualification required separately.
- No production flags or registrations until actual owner tenant mapping
  and dedicated authority/privilege and these tests are explicitly approved.

This patch is only the consumer-side immutable integrity contract, not the
SQL implementation, role authority, actual private store, or live V2 job.
