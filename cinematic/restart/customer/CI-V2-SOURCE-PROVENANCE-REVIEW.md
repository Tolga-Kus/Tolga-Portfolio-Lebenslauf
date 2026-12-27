# Original signed exchange source proof — disposable review only

The existing customer V2 service validates signed Core replies. Its old receipt
does not preserve where the verified bytes came from. This candidate adds a
server-only, immutable proof object at original transport success and an explicit
review-only fixed completion adapter. Existing result JSON and default server
behavior do not change; the live gateway does not supply the adapter. Neither
this file nor its SQL is a deployment/migration or production readiness claim.

- HMAC/correlation/request SHA/strict payload and independent before/after
  authorization remain compulsory. Proof is branded in a private WeakMap;
  a clone or JSON object cannot authorize completion. No raw bearer, HMAC,
  signature or secret survives in the proof. Replay is not an original source.
- The authenticated initial session is pinned across the service reads. Proof
  binds original user/session/tenant/order/approval/request/resultRef, Core
  project, grant evidence and **grant-qualified commit**. The Core protocol does
  not sign its deployed commit: this value must never be treated as deployment
  provenance. Request and response digests are computed from the actual signed
  wire bytes, not re-serialized JSON.
- Only a fully validated draft-ready receipt can be a render source. Existing
  needs-input, legacy and historical receipts remain in their original workflow;
  they cannot be backfilled into the sidecar. In explicit review mode a member
  may register an advisory approval but cannot persist an owner-render source.
  This can leave an unconfirmed approval, intentionally never retried.
- The one fixed completion statement locks the original approval, order,
  active owner membership and grant, rechecks scope/grant/session/expiry, then
  inserts receipt and sidecar atomically. Exact PostgreSQL JSONB UTF-8 bytes
  (not JS canonical protocol bytes) produce independent source/outcome SHA256.
  The sidecar has unique original request/approval/resultRef; insert error rolls
  back receipt. No arbitrary SQL is exposed by the adapter. No UPDATE/DELETE or
  browser/runtime grants are added. It does not expose a source read API.
- The fixture uses a disposable admin connection to exercise SQL; it is NOT a
  production role proof. Existing restricted customer runtime does not have
  row-lock privileges needed by the statement. A reviewed narrowly scoped
  definer operation and role grants would be required for production; do not
  add UPDATE privileges to the runtime to bypass this blocker. The existing
  stable session helper reads a statement snapshot; concurrent Auth-session
  revocation/expiry after statement start is not yet a production linearizable
  proof. Need independently reviewed identity/session locking and fresh checks,
  native multibackend race tests, and exact persisted source/intent readback.
  No native concurrency result is claimed here.

Local checks: existing response/transport/service/fixed-operation tests plus
new source provenance test; disposable PGlite companion. Native CI integration:
after existing Customer V2 schema/identity fixture, import
`checkCustomerSourceProvenanceNative` from
`./ci-v2-source-provenance-native-fixture.mjs` and await it with
`{query,Pool:pg.default.Pool}` in `worker-postgres-ci.mjs`; this remains pending
until actual native CI runs. Add `jarvis-v2-source-provenance.test.mjs` to the V72
explicit Node test list if its existing glob does not include it.
