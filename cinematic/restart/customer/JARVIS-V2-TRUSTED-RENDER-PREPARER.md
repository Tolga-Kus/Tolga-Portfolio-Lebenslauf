# V2 trusted private render preparer (review-only)

This module composes the existing strict V2 landing validator with the actual
private Studio renderer using a deliberately narrow synthetic Murmur design
study. It maps the exact approved topic (with explicit Muster prefix) and three
or four unchanged approved benefits; it is NOT a full native landing export,
browser QA, storage, issuer, publication, service startup or live capability.
There is no network, SQL connector, route or side effect. Overflow is rejected,
never silently truncated.

The server-only caller must separately authenticate and verify an exact
tenant owner, user, session, order, original approval/request, result,
mission/step, independent pending render intent, pinned Core revision and
fresh enabled grant. The reader contract must enforce all of those scopes in a
single trusted DB read with independent source provenance, not return
caller-supplied values echoed as proof. Its source approval is V2 and
landing_page.draft.generate only. The original source result must be the
immutable previously verified Core receipt, not a resubmitted user payload.
The approval's persisted row does not itself establish its Core revision;
future trusted provenance must independently bind that revision.

Use PostgreSQL convert_to(a.input::text,'UTF8') bytes and SHA256 of those exact
bytes; use the immutable persisted outcome text bytes likewise. Never
re-serialize the approved JSONB input in JavaScript, because PostgreSQL JSONB
text ordering and numeric scale can differ. The preparer strictly validates
the approved landing payload against parsed input bytes. A trusted pending
render intent is not a render approval; the proof cannot produce one. The
opaque object can access a private copy only in the same local preparer
instance and exact binding before expiry; it cannot bypass any later identity,
approval, database, or browser checks. Revocation after preparation requires
an independent fresh authoritative read and atomic transaction; inspection
alone does not establish current authority.

No hosted identity helper, grant, role, migration, configuration, secret,
gateway wiring or approval issuer is included. Never enable or apply one
from this fixture. A later independently reviewed approval handshake and
durable transactional storage must bind the exact resulting bytes and
metadata, re-read identity and provenance, and qualify actual browser QA.
The current study deliberately does not render all approved content.

Tests use synthetic fixtures only. Node test runs the actual existing private
renderer; PGlite probe verifies native PostgreSQL JSONB exact UTF8 byte/digest
bridge and rejects a changed stored input. PGlite role checks are not part of
this probe. No actual hosted receipt, customer job or data access is claimed.

Run from repository root:
  node --test cinematic/restart/customer/jarvis-v2-trusted-render-preparer.test.mjs
  node cinematic/restart/customer/jarvis-v2-trusted-render-preparer.pglite.mjs
