# Module 04 — Founder Template Products: full CRUD and live catalog

**Dependencies:** 00, 01. Implement with master and shared contracts.

## Existing foundation
`routes/console.tsx` market tab, `components/app/Billing.tsx`, `lib/billing-contract.ts`, `billing.server.ts`, `public-site.server.ts`, `use-catalog.ts`, `routes/market*.tsx`, `ArtCover.tsx`, billing and studio publishing migrations. Current `configure_product` configures products using slug, price, publish/sale flags, rights and private delivery link; catalog still has legacy static presentation dependencies. Confirm actual create/update behavior before extending.

## Required behavior
- Founder can create draft product with unique slug, title, description, category/collection, price in paise, thumbnail/preview images, optional existing artwork motif, license/version/terms, rights confirmation and private Canva delivery link. Validate fields, safe HTTPS Canva URLs and media; prevent slug collision. Use existing storage and image conventions; public preview assets must be intentionally public, never actual private delivery files.
- Read all products including drafts/archived with search, category/status filters and pagination. Edit title/description/price/previews/licensing; use revision checks for concurrent edit safety. Separate save, publish, enable sale, unpublish and archive actions. Sale must require valid delivery asset, rights and active publication. Archive referenced products rather than destructively deleting; allow hard delete only eligible never-purchased/unreferenced draft if confirmed safe.
- Database-backed public catalog and authenticated client catalog share authoritative records and prices. Update dynamic routes, collections, homepage market highlights, cart/product helpers as needed so a newly created product works without adding hardcoded source entries. Preserve existing products and price/visibility; no seed rewrite or automatic enable sale. Unpublished product detail returns appropriate not-found; database failure must not resurrect hidden static fixtures. Public projection excludes delivery URLs, internal rights notes and private records.
- Preserve previously accepted invoice/line license snapshots and buyer entitlements on price changes/archival. Historical purchases remain available under existing rights/refund rules. Do not expose delivery URL before verified fulfillment.

## UI preservation
Use current founder market page, existing workspace panels, review/confirm forms, record cards and artwork/preview styles. Add an Add Template button, editor and edit/archive controls using existing patterns. Public and client cards keep current visual language and motion; no palette/layout overhaul.

## DB/API
Extend existing `billing_products`, `billing_assets`, `studio_catalog` and catalog/operation RPCs as appropriate after inspecting schemas; avoid parallel duplicate catalog. Add validated create/update/archive actions with founder + MFA authorization at server and RPC, revision/idempotency, scoped storage policies and audit event. Update public projections and all typed consumers together. Prepare additive SQL and owner validation: constraints, grants, rights gate, public field projection and historical references.

## Acceptance
Founder can create draft, edit, publish/unpublish, enable/disable sale and archive from UI; new product appears on both catalog projections and detail route with correct price. Anonymous/client CRUD denied; invalid media/link, duplicate slug, stale revisions and missing rights rejected. Old purchased pack remains accessible despite archival; no unpaid access. Existing quote/billing and marketplace tests preserved. Test desktop/tablet/phone using existing theme.

**Deliver:** product lifecycle evidence, tests, migration/validation and exact active consumer mapping.
