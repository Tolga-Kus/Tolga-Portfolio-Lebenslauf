# Local explicit V2 render review handshake (not an issuer)

The faithful one-template preparer is now connected to a local, one-use
review handshake. No hosted route, role, migration, storage, production
activation, browser QA result, real render approval or delivery is created.
This is a disposable local qualification, not an authorization server.

Only a trusted server caller may call the static factory. It configures two
independent readers: current authenticated owner/tenant/user/session and
the separately verified immutable V2 source approval/receipt, scoped grant,
source provenance and pending render intent. The actual bearer/session and
owner membership must come from the authenticated server, never a browser
body or values reflected from the requested binding. The persisted input's
exact PostgreSQL JSONB UTF8 bytes, existing strict landing validator and
full original Murmur renderer are consumed by the factory-owned opaque
preparer; no arbitrary renderer or user-supplied HTML, raw proof, receipt,
or token from another instance is accepted. No private customer data is
part of these tests.

1. Prepare returns only an instance-private opaque token as before.
2. Begin review independently reads the live owner/session plus exact
   source/intent, checks the prepared bytes and receipt again and returns
   a private byte copy for visual review. It allocates three distinct
   candidate IDs and constructs the exact #206 artifact descriptor and
   bounded expiry (including session, source, grant freshness, intent,
   and at most five minutes). These IDs are not issued database approvals.
   Only one pending review per intent can be created by this instance.
   A 256-bit cryptographic challenge is returned once; only its exact digest
   is retained. The review digest commits to the complete fixed-order UTF8
   envelope, including descriptor, source outcome hash, intent and grant.
3. Decision accepts only the literal approve_render or reject_render,
   exact review/nonce/digest and the same independently authenticated
   owner/session, not an approved:true or body-supplied identity flag.
   It re-reads current source/grant/intent and exact bytes/receipt before
   replacing the immutable pending record, with expiry/clock checks, no
   await between exact record CAS and state replacement. One successful
   decision consumes the challenge. Reject is terminal. Decision bytes
   and their exact hash are returned as copies; still no real approval.
4. Claim requires the exact approval decision digest, same scope, unchanged
   bytes/receipt and fresh source/intent/grant/session. The existing #206
   exact descriptor and bytes contract qualifies its copied byte candidate.
   A single local CAS can claim the candidate; subsequent claims and
   concurrent losers are denied. Claim does not store bytes or issue a
   render approval. There is no actual artifact effect to undo.
5. The currently authenticated same owner/session may revoke pending or
   approved local review even if source, intent or grant is revoked/expired.
   Independent session reader is used without requiring the source reader.
   If a local claim was already completed, revoke reports that fact and
   does not claim rollback. An in-flight decision/claim loses to an earlier
   revocation because it no longer observes the same immutable record.

The envelope has exactly these six fields, in fixed insertion order:
schemaVersion, descriptor, sourceOutcomeHash, intentId, grantEvidenceHash,
challengeHash. Challenge hash is SHA256 of the 32 random bytes, conveyed
as a 64-digit lowercase hex challenge to the reviewing session. Review
digest is SHA256 of exact envelope UTF8 bytes; decision digest is SHA256
of exact fixed-order decision bytes. A later DB stage must preserve and
hash those bytes, not recanonicalize JSONB in JavaScript or PostgreSQL.
All returned metadata and byte buffers are copies. Local monotonic clock
checking and CAS prove only a single process's memory semantics.

Future production requires independently verified hosted owner/session and
source provenance, trusted render-intent creation, authenticated origin
and CSRF-protected one-time decision, separately reviewed durable issuer
and revoker, narrow restricted roles and same-lock transaction binding
the exact reviewed byte envelope, identity/grant/expiry/revocation and
atomic private storage/receipt. The current review/decision/claim Map is
not durable and cannot be substituted for production authority. Browser
qualification must independently verify the exact private artifact;
neither the local review nor fixture creates such evidence.

Run from repository root:
  node --test cinematic/restart/customer/jarvis-v2-render-approval-handshake.test.mjs
  node cinematic/restart/customer/jarvis-v2-render-approval-handshake.pglite.mjs
The standalone PGlite probe creates only disposable owner and source
fixture tables, verifies actual JSONB UTF8 and exact envelope/decision
byte SHA256, tests a separate scoped owner/session read, rejects foreign,
member, changed source, duplicate and expired/revoked cases. It does not
exercise hosted roles/grants, multi-process database CAS or any real
approval/artifact record. Node tests use the actual native renderer and
verify async races, expiry and one-time challenge.
Required Edge functions, hosted migrations, secrets, flags and role
changes: none. Do not deploy or enable any review endpoint from this proof.
