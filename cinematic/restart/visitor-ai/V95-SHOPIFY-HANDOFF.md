# V95 – Shopify delivery handoff

The customer product factory generates a deterministic ZIP of the five V94 files and a separate handoff JSON. SHA-256 binds exact archive bytes, the original manifest and the product/version/channel idempotency key. The frontend verifies the archive bytes and the key before providing downloads. No external mutation, storage or pricing is implied.

## Required delivery workflow (not yet implemented as a live adapter)
1. Store the handoff key in a durable tenant registry; atomically reserve product/version/channel and reject conflicts. A key alone is not a durable lock.
2. Check the authorized customer shop identity, current scoped grant, product/variant IDs and product/version history. Never use operator credentials.
3. Create a draft only after reservation. On uncertain provider response, reconcile before any repeat. Verify product and variant IDs on readback.
4. Attach the ZIP only to the intended digital variant after verifying no existing/newer attachment. Replacing a file requires explicit approval. Read back name and byte size; this is not proof of SHA-256.
5. Complete test checkout with no real charge; retrieve delivered file and compare SHA-256. Keep test and live sales separate.
6. Publication requires documented commercial, legal, price, privacy and channel approvals, test checkout and successful delivery; store provider publication receipt and independently verify the public listing.
7. Report status from evidence, never from intent. No automatic retry of unknown external effects.

## Verification
Ten isolated ZIP logic checks passed in authoring; the new gateway tests independently parse the ZIP central directory, CRC and exact UTF-8 bytes. V94 CI had passed account tests, full build and browser pilot but failed the database service test because V93 added a receipt and changed repeat-start semantics. V95 updates that test to verify exact receipt fields, digest, one persisted execution and unchanged cross-tenant/revocation denial. Fresh CI and an actual browser download/Shopify checkout remain release gates. No database or live configuration changes.
