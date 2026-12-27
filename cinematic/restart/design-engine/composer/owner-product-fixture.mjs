// Synthetic local V2 product/text/funnel receipt fixture. Not a real product, approved customer or provider record.
export const ownerFixture={
  "schemaVersion": 1,
  "mode": "owner-draft",
  "scope": {
    "ownerId": "00000001-1111-4111-8111-111111111111",
    "missionId": "m-economic-v2",
    "stepIndex": 4
  },
  "sources": {
    "product": {
      "step_index": 1,
      "capability_id": "product.offer_draft.generate",
      "artifact_id": "00000002-1111-4111-8111-111111111111",
      "version_id": "00000003-1111-4111-8111-111111111111",
      "version": 1,
      "content_hash": "sha256:175b12272555a40262614be81c4759eb144278dca736e85b51eee16ab0c25712",
      "envelope_hash": "sha256:8056df8ee89144d2d197ab967c47adfb4d3312a08f2fd10d205cfbae8a8a3ce6"
    },
    "landing": {
      "step_index": 2,
      "capability_id": "landing_page.draft.generate",
      "artifact_id": "00000004-1111-4111-8111-111111111111",
      "version_id": "00000005-1111-4111-8111-111111111111",
      "version": 1,
      "content_hash": "sha256:e345cab91db164892107a705a3e9de1678665ab29d30df19b6c6be7d811b9089",
      "envelope_hash": "sha256:85867b925674040fd927a84a2580a3b0ab7d986834dccfda175e3dd72ee04cc3"
    },
    "funnel": {
      "step_index": 3,
      "capability_id": "funnel.draft.generate",
      "artifact_id": "00000006-1111-4111-8111-111111111111",
      "version_id": "00000007-1111-4111-8111-111111111111",
      "version": 1,
      "content_hash": "sha256:a5f396ec9081542a845071c08c7763e8bd13283900b671476c8bda43269213fe",
      "envelope_hash": "sha256:fef45c02821cf2d174ac6a073b6bb3b0ad03fd570bce338f755afe5f84d9f318"
    }
  },
  "name": "Checkliste Übergabe-Test",
  "headline": "Checkliste Übergabe-Test",
  "description": "Das Angebot umfasst Checkliste Übergabe-Test. Der Festpreis beträgt 19,90 EUR.",
  "benefits": [
    "Checkliste Übergabe-Test"
  ],
  "targetAudience": "B2B",
  "proposedPrice": 19.9,
  "currency": "EUR",
  "factsLabel": "Inhalte aus intern bestätigten Entwürfen; noch keine veröffentlichten Verkaufsangaben.",
  "reviewRequired": true,
  "claimsVerified": false,
  "published": false,
  "externalActions": false,
  "briefHash": "sha256:09ad9223e89d5a1e7448028d34d69caaecd5a21c3f6b04e6f7876cdd32028ad3"
};
export const ownerScope={tenantKind:"owner",tenantId:ownerFixture.scope.ownerId,ownerId:ownerFixture.scope.ownerId,requestId:"owner-render-fixture",missionId:ownerFixture.scope.missionId,stepIndex:ownerFixture.scope.stepIndex};
