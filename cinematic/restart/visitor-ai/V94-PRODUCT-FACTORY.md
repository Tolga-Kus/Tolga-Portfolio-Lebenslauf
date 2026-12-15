# V94 – Local product factory pilot

## Implemented
Authenticated customer members can generate the fixed RampenControl DE/TR 1.0 kit using `product.kit.generate`. Five downloadable files: standalone offline HTML, bilingual instructions, synthetic CSV examples, logic test report and manifest. Each non-manifest file has SHA-256 and exact UTF-8 byte length; the manifest has a separate checksum. UI checks these before offering downloads. No external API or owner account is used. Repeated generation of the same version produces the same files, not a new product.

## Market and release
Product reference DEU-20261214-LOG-01; opportunity from the 14 December market radar. Evidence concerns the product category, not customer purchase commitments. The earlier proposed €59 net download / €790 net service pilot are hypotheses only. Neither amount is assigned in Shopify. No live listing, product rights/license approval, taxes, delivery validation or payment acceptance implied.

## Verification
Ten isolated logic checks were run during authoring. Run `node --test cinematic/restart/visitor-ai/gateway.test.mjs`, browser smoke tests (desktop/mobile, input, 30 demo records, CSV download, file hashes, tenant switch, logout), and verify the customer project before merging. HTML data lives in memory; no CSV import, persistent database, ERP integration or local time conversion. All time inputs are UTC.

## Remaining production gates
Durable tenant product registry, scheduled job orchestration and fresh market evidence; duplicate prevention and immutable version storage; authenticated customer-specific Shopify draft and file upload; verified download/checkout; licensing, legal and pricing approvals; publication and receipts. No automatic external mutation in V94. V91–V93 remain prerequisites.
