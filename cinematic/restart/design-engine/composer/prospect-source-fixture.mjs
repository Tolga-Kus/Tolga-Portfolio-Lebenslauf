// Synthetic test-only saved profile source, no real company consent or contact.
export const prospectSource={
  "schema": "mos-private-customer-studio-source-v1",
  "owner": "11111111-1111-4111-8111-111111111111",
  "conversation": "22222222-2222-4222-8222-222222222222",
  "ref": {
    "artifact_id": "33333333-3333-4333-8333-333333333333",
    "version_id": "44444444-4444-4444-8444-444444444444",
    "version": 1,
    "content_hash": "sha256:373b8d28dd62a085d43721088d4464e4396f795527a4e3de4783ca101170ca74",
    "envelope_hash": "sha256:43d6f87f6bc312e961eb157e18634af2909e0f3a3c4fef5cf83cac6cd6306314"
  },
  "brief": {
    "mode": "public-source",
    "template": "undertone",
    "name": "Muster Studio Nord",
    "officialUrl": "https://example.com/",
    "checkedOn": "2026-12-24",
    "services": [
      {
        "label": "Damenhaarschnitt",
        "sourceUrl": "https://example.com/leistungen"
      },
      {
        "label": "Färben",
        "sourceUrl": "https://example.com/leistungen"
      }
    ]
  },
  "source_page_hashes": [
    {
      "url": "https://example.com/",
      "sha256": "d2632de3b137924be5d89d1b30df03a63efac70af53f9320ab5ab2b57323f906"
    },
    {
      "url": "https://example.com/leistungen",
      "sha256": "643e3d10e6ef52933c5a5d444c0ba778ebe959fabea8ceb848123cbe1a312ba4"
    }
  ],
  "authority": "DRAFT_ONLY",
  "published": false,
  "externalActions": false,
  "sourceBriefHash": "sha256:130e7d19df29802791b168d898dcdd60a93ee9aa9d7ae9e7e7e68290793e7d69"
};
export const prospectScope={
  "tenantKind": "owner",
  "tenantId": "11111111-1111-4111-8111-111111111111",
  "ownerId": "11111111-1111-4111-8111-111111111111",
  "requestId": "synthetic-customer-render",
  "missionId": "m-synthetic-prospect",
  "stepIndex": 2
};
export const prospectDesign={
  "id": "undertone",
  "registryVersion": 1,
  "commit": "b823a3444fb8754d0d63205e3376811d2878de2a",
  "kind": "native-8b",
  "origin": "8bsite/hair-salon-website-template",
  "license": "MIT",
  "registryReviewCommit": "51c2e885a697e3e7839011328b92d527c852e18c"
};
