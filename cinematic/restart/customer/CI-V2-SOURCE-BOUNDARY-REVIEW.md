# Original source receipt — narrow disposable boundary

This follow-on qualifies an isolated fixed database boundary for the original
source provenance candidate. It deliberately adds no hosted migration, role
activation, credential, service route, gateway binding, render intent, mission
or step mapping. Original source only. The caller must be a trusted
server-owned adapter, not browser JSON or a generic database client.

## Privileges and identity

Two NOLOGIN fixture roles, writer and reader, receive schema usage and exactly
one named function EXEC each. No direct SELECT/UPDATE/DELETE/INSERT on source,
approval, receipt, grants, membership or Auth tables. Reader cannot complete,
writer cannot read. Existing customer runtime, anon, authenticated and worker
roles receive nothing. The CI admin-owned functions have a fixed empty
search_path and fully qualified tables. The writer consumes only already
brand-validated provenance from the original service; a compromised trusted
writer connection which bypasses that code has not been made into a
cryptographic verifier. The DB does not hold a Core HMAC secret. Writer and
reader login identities remain a deployment boundary.

The internal inaccessible helper locks the exact original Auth user and
session in that order using FOR SHARE, then checks confirmed nonanonymous,
not deleted, not banned and session not expired using clock_timestamp.
There is no Auth row projection to either runtime. The completion and read
functions require READ COMMITTED; they lock original approval, order,
membership and grant, recheck full scope and current expiry after waits.
The reader additionally locks exact original receipt and proof, verifies both
persisted JSONB UTF-8 byte digests, and returns only the original source bytes,
wire hashes, resultRef and qualified grant information. It requires the same
original requester and session AND a current active owner membership; new
session for the same user, a member, old/no-proof receipt, stale/changed grant,
mutated bytes or expired source denies. No inference of missionId, stepIndex,
intentId, rendering authority, actual Core deployment commit or artifact.

## Scope of serialization proof

In PostgreSQL FOR SHARE conflicts with row UPDATE/DELETE. The proposed native
fixture uses independent login backends, checks actual pg_blocking_pids,
and tests source completion versus committed mutations of Auth session,
Auth user, owner membership and grant in both orders. It tests original
source read versus session mutation in both orders and a real expiration
crossed while waiting for an authority row lock. Local PGlite exercises
actual SQL, scope, role denial, byte readback and mutation; it cannot prove
concurrent native locking. Only a passing actual native CI invocation
establishes those specific row-mutation outcomes; here native is pending.

**Not a general external Auth revocation guarantee.** The current external
Auth implementation and all refresh/logout/banning/account removal semantics
have not been proven to mutate these particular rows in a compatible
transaction. JWT/token revocation, provider-side invalidation or expiry
outside those rows cannot be inferred. Before production, verify the actual
Auth implementation and all supported revocation paths against the same
lock/check boundary, including the correct current-session verifier and
transaction semantics; deny native execution for any unqualified path.
Production function ownership and privilege grants separately require review:
this fixture uses the disposable admin as narrow definer owner and never
grants UPDATE or Auth SELECT to runtime roles. Do not copy fixture roles or
grant broad table UPDATE to make row-lock SQL pass. This qualification is
server-only, not an actual live customer/owner mapping test.

## Integration

After the original provenance fixture in worker-postgres-ci.mjs, import and
await checkCustomerSourceBoundaryNative({query,Pool:pg.default.Pool}) from
./ci-v2-source-boundary-native-fixture.mjs. Native CI creates separate
ephemeral writer/reader login roles with SET-only membership, no secrets
outside disposable localhost customer_ci. The PGlite wrapper rejects the real
database guard then temporarily strips it only for its in-memory fixture.
No production auth/revocation, permission or database changes are made.
