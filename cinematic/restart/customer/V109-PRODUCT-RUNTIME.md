# V109 – Product registry runtime and deployment boundary

V108 platform CI (49446548912) passed all five jobs, including actual restricted PostgreSQL storage, concurrent idempotent reservation and revoked session denial. Separate Core disabled-endpoint CI (49446548989) reached the first expected 503, then timed out; a single failed-job rerun was requested. Do not equate this with a signed live qualification.

V109 connects the previously injected product registry query adapter to the gateway entrypoint via a dedicated TLS pool. Uses existing pinned customer project, fixed login name, explicit SET LOCAL ROLE and per-transaction verification of project marker, database name, restricted login/runtime roles and exclusive non-inherited membership. Default off; no fallback to Jarvis or admin credentials. New schema proposal creates a NOLOGIN account, grants only the dedicated runtime role, and creates a read-only identity marker. No hosted database changes.

## Deployment gate (not executed)
- Full CI on current combined commit, independent review of privilege grants, hosted project identity and storage.
- Apply approved V108/V109 schema to the dedicated customer database only, never the Core project. Verify permissions, advisor results and RLS.
- Provision a separate strong credential outside Git and enable the dedicated login only after review. Verify SSL enforcement and trusted CA.
- Configure server-only CUSTOMER_PRODUCT_DB_HOST, CUSTOMER_PRODUCT_DB_PROJECT_REF, CUSTOMER_PRODUCT_DB_PASSWORD, CUSTOMER_PRODUCT_DB_CA and CUSTOMER_PRODUCT_DB_SSL_ENFORCEMENT_CONFIRMED. Enable CUSTOMER_PRODUCT_REGISTRY_STORAGE_VERIFIED and CUSTOMER_PRODUCT_REGISTRY_ENABLED only after evidence. No secrets in browser or logs.
- Test two customer owners, member denial, revoked session, duplicate concurrent reservation, reload and archive integrity. Roll back by disabling the feature and login; preserve immutable stored data.

No Shopify write, external publishing, payment, product scheduler or multi-template registry added. Next commerce step: tenant-scoped provider grant, durable operation reservation and actual draft-only adapter plus readback; unknown effects require reconciliation, not retries. No live release without independent approval.
