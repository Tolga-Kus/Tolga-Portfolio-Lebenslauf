# Original verified source → pending render intent (disposable review only)

## Actual repository finding

The Customer project's order schema has an order UUID and per-tenant order
slot (agent-queue-schema-proposal.sql 07503218). Native approvals have an
approval slot used for sequential advisory question/draft exchanges
(jarvis-native-receipts-schema-proposal.sql 74ac9037). Local worker execution
storage is one advisory local_plan snapshot per order (worker-storage-schema-
proposal.sql 974b3cd9). None establishes an immutable MASCHINE OS mission and
step mapping. Domain plans are static advisory text. The actual signed Core
V2 request/reply does not sign missionId/stepIndex. Current trusted source
boundary returns source bytes/digests, not mission identity. Order UUID or
approval slot must never stand in for mission identity or step index.

**Production remains blocked:** independently qualify actual Core planner
mission/step storage, immutable tenant/owner/order/session/request linkage
and signed/verified provenance. A customer-local synthetic step or a
backfilled record cannot be used as evidence for a real Core mission.

## Minimal disposable contract

The new fixture's independently seeded synthetic planner step exists BEFORE
the original signed draft exchange, with a specific expected source request
UUID and independently generated mission UUID/step index. Its exact canonical
PostgreSQL JSONB UTF8 plan bytes and digest are constrained to the typed
scope/mission/step/capability values. This is only test data, not a genuine
production mission, signature or external provenance source. No runtime can
insert, update, delete or select the planner mapping directly.

A single trusted source-intent runtime may call two fixed disposable
definer functions: issue and read. Scope is independently authenticated
tenant/order/original requester/original session/approval and current
qualified commit/grant. The source boundary locks/rechecks the exact
original source receipt/provenance, owner and separate identity/session;
the intent functions also lock the existing planned step. A missing,
different-session, or post-receipt plan cannot establish intent. One original
source and one mission/step may produce at most one intent. The intent ID is
server generated; no client-supplied missionId, stepIndex, resultRef,
source hashes or intent ID is accepted by issue. The committed pending
intent binds original source digest, outcome digest, resultRef and qualified
grant; its expiry is the minimum of live source approval, grant validity,
session/JWT expiry, and 5 minutes. Source/grant/session/mapping changes deny
readback; current time is checked after waits.

The reader converts only exact tagged SHA256 values (sha256: followed by
64 lowercase hex characters) to the existing bare hash binding, recomputes
input digest over exact PostgreSQL UTF8 bytes, verifies source result linkage,
and returns the existing trusted preparer shape including actual current
expiry/grant timestamps. The trusted static renderer can consume it locally.
The caller's authenticated identity is still an independent server input;
this is not a browser authentication/CSRF route, approval or issuer.

No durable review intent is staged in the existing ci_dreview_intent table,
no render approval is issued, no artifact is stored, no provider or public
effect occurs. The next integration would need an independently reviewed
real planner provenance source and a transactional mapping from this intent
to the existing durable review contract, not fixture admin authority. Existing
source boundary limitations about external Auth revocation still apply.

## Qualification

Local PGlite performs real signed exchange → prior synthetic planner mapping
→ pending intent → exact trusted faithful Murmur preparer, source re-read,
duplicate, late/missing plan, wrong session, expired source, changed grant,
tampered binding and direct role/table denial. It does not prove real
native concurrency, real planner provenance or production role ownership.

Potential native CI companion after checkCustomerSourceBoundaryNative:
import and await checkCustomerPendingIntentNative({query,Pool:pg.default.Pool})
in worker-postgres-ci.mjs. It checks actual independent runtime logins and
duplicate intent insertion waits via pg_blocking_pids. Native remains
unexecuted here. No hosted migration/route/roles/credentials/flags are added.
