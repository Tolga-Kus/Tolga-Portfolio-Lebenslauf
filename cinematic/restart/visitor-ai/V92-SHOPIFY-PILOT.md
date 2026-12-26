# V92 – Customer Cloud: isolated Shopify read pilot

## Scope and trust boundary
The only newly implemented customer provider operation is `shop.counts.read`, limited to catalog counts (total and active) via Shopify Admin GraphQL 2026-10. No orders, customer records, financial data, product writes, publishing, or checkout actions. It is an independent customer adapter, not execution through the operator's Jarvis session. The operator catalog remains a historical snapshot. A configured pilot is not evidence of live connectivity.

## Activation checklist (all prerequisites required)
- V91 accepted, complete Node suite and browser smoke test green.
- Separate customer-owned test shop, confirmed tenant and shop GIDs, separate narrowly scoped app token with exactly `read_products`; never reuse operator credentials.
- Confirm tenant's authorization and data-processing terms. Store the token only in server-side secret storage; never in source, client config, or logs.
- Set `CUSTOMER_SHOPIFY_PILOT_TENANT`, `CUSTOMER_SHOPIFY_PILOT_DOMAIN`, `CUSTOMER_SHOPIFY_PILOT_SHOP_ID`, `CUSTOMER_SHOPIFY_PILOT_TOKEN`. Set `CUSTOMER_SHOPIFY_READ_GRANT_VERIFIED=true`, `CUSTOMER_SHOPIFY_DATA_TERMS_CONFIRMED=true`, then `CUSTOMER_SHOPIFY_READ_ENABLED=true` only after review. All flags default off.
- Set the operator domain variables to their actual domains if there are additional operator stores. The known operator test shop is hard-denied.
- Run two-company E2E: owner can read own shop; other tenant and member denied before provider call; revoke owner membership and verify denial; prove provider shop identity and scope readback.
- Confirm zero product mutations and no credential exposure. Disable the enable flag on any mismatch.

## Verification and limitations
Run `node --test cinematic/restart/visitor-ai/gateway.test.mjs` from repository root and verify the customer browser UI. This branch is not production-ready until tests and deployment checks are recorded.
A single tenant is supported by design. Cooldown is per process, not a durable quota; before multi-instance operation use durable per-tenant quota and execution receipts, auditable grants and revocation, per-tenant vault-backed credential resolution and production security review. No automatic retries. A successful response reports source precision, not revenue or a public publication state. Shopify may report only lower-bound counts at the limit.

References: https://shopify.dev/docs/api/admin-graphql/2026-10/queries/productsCount ; https://shopify.dev/docs/api/admin-graphql/2026-10/enums/CountPrecision
