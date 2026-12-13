# Module 07 · Northfield Market and My Library

> Build the public Canva catalog and private buyer experience with [shared platform contracts](../platform-contracts.md) and Modules 02–03, 05–06. Blueprint pp. 3, 7, 9–10, 15–16, 18.

## Catalog and publishing

- Build `/market` as an editorial gallery with responsive masonry-like composition and consistent DOM reading order. Add categories, search, sort, shareable filters, accessible image previews and helpful empty results. `/market/[slug]` shows cover, sample gallery, actual count, dimensions, file type, Canva Free/Pro requirements, license summary/version, support/refund terms and price. Deep links work with JS enhancements unavailable. Create a Console draft/publish form with validation for title/slug, product data, asset rights, license policy and private delivery asset. Unpublish stops new purchases and keeps valid prior order access.

| Illustrative pack | Count | Proposed INR price |
| --- | --- | ---: |
| The Café Collection | 30 editable posts | ₹299 |
| Festival Edition | 50 editable posts | ₹499 |
| The Wedding Edit | 20 templates | ₹399 |
| Campus Collection | 40 editable posts | ₹349 |

- Use original or permitted templates and cleared public previews. Verify the current Canva product licensing terms and any buyer Pro assets before publishing. Capture documented rights and any asset requirements. Keep irrelevant client identifiers out of reusable work. Use a supported Canva template link for delivery where needed. License copy should acknowledge that links can be shared after disclosure.
- Order creation follows sign-in with a safe return path, authoritative server pricing, frozen order/line/invoice snapshots and Module 06 checkout. An order has buyer ownership, independent of org membership. A single-pack checkout is sufficient at launch. Reuse an existing open checkout where appropriate, and direct an existing owner to the library or explain a deliberate repurchase policy. Keep pending/rejected/expired/paid/refunded views resumable.

## Access and fulfillment

- Hold private link records and downloads apart from public preview data. As part of verified UPI fulfillment, persist the order state and grant one active entitlement per buyer + product using order item sources. Keep the proof required for refund/revocation and for valid separate source grants. The timed email is an outbox event linking to the authenticated library only.
- Use `/space/library` for owned packs, product/license details, access instructions and purchase history, with a direct link to `/space/orders` for pending orders. Validate the current buyer and entitlement before returning a Canva template link or short-lived protected download. Keep the response private/non-cacheable. Prevent private URLs from entering public payloads, click analytics, sitemap or transactional message content. Console can trigger a duplicate-safe resend of the library link to the original verified recipient.

## Acceptance

- A buyer finds a pack, resumes checkout after auth, submits evidence and gets access after one reconciled payment. Refresh/retry never generates two fulfillment records. Rejected payment and a different buyer cannot see or retrieve the private link, including through direct product access.
- Unpublish a purchased pack and verify an eligible buyer retains access. Verify relevant refund/revocation behavior and repeated delivery messages. Confirm public markup, network payloads and metadata contain previews only.
- Verify keyboard gallery navigation, touch filters/lightbox, readable license and checkout on mobile, tablet and laptop using synthetic products.

[Canva product licensing guidance](https://www.canva.com/help/using-canva-to-create-products-for-sale/)
