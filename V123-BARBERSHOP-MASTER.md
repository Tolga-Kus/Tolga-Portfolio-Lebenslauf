# V123 — Barbershop master / Studio 01
Status: implemented editorial layout and reusable media slots; photographic assets and visual acceptance pending. Not a replica of the Instagram reel. Reference: https://instagram.com/p/DgjvCNvs0p8 (caption available; actual frames not accessible at time of implementation).

## Original art direction
Dark charcoal, restrained warm gold, large editorial serif typography, narrow navigational labels, five continuous chapters. Existing cinematic-barber layout in Midnight uses the new master. Other themes retain the existing scene layout. No third-party runtime or external requests.

## Asset production contract
- Two matching images, same fictional adult subject, camera, crop, background, clothing and lighting. Before: unstyled longer hair and untrimmed beard. After: finished haircut and groomed beard. Natural skin texture; realistic salon lighting. Original or licensed assets only. Do not label synthetic imagery as customer work.
- Capture/produce a landscape image pair with the subject centered in a medium portrait, neutral expression, clean dark background. Use the same seed/reference when generating the second state. Export JPEG/WebP up to 2 MiB per image and 16 megapixels. Keep source originals and generation/licence records outside the public bundle.
- Optional future continuous transformation: create aligned intermediate frames (same subject and framing), review identity consistency, lighting and geometry, then implement a deterministic scroll frame sequence. V123 uses V122 two-image crossfade only, not a true morph.
- Fallback without assets is an explicitly labeled illustrative vector preview. No premium certification based on fallback.
- Booking and contact require separate integration and verified target; current navigation ends at offer/consultation draft.

## Reuse
Select Cinematic / Barbershop and Midnight; load your own approved media; replace brand, headline, offer, advantages and text; export HTML and V2 project JSON. Master markup and CSS remain shared, not copied per customer.

## Acceptance
Compare against actual reference frames when available. Check both images decoded, no layout overflow on 390px/1440px, scroll progression and manual compare, reduced motion, link navigation and HTML/project export. Confirm licence/provenance and no external traffic. No live release before acceptance.
