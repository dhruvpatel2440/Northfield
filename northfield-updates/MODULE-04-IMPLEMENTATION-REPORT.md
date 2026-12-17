# Module 04 implementation report

Prepared 16 December 2026. Module 04 only. Local implementation is complete. File 21 is owner reported applied and file 22 is owner reported metadata validation passed. Hosted signed-in/storage acceptance remains pending. Module 05 has not begun.

Owner-result update: the supplied JSON matches all expected file 22 checks. Both functions are SECURITY DEFINER with empty search paths, the 17 columns and RLS/grants/storage policy match, and every reported integrity/projection count is zero. The six existing packs are published with sale disabled and prices of 24900/29900/34900/49900/44900/39900 paise for bakery/cafe/campus/festival/night-market/wedding respectively. No repeat SQL is required. This supersedes the original pending-SQL instructions below; it does not establish hosted workflow or storage-upload acceptance.

## Scope and preservation

Read the project instructions, handoff, Module 04 and shared contracts, then extended the existing product/billing implementation. Branch `codex/module-04-template-products` starts from `9cfb03b919c0cf6839f865274c34d7152de5f06d`. Approved earlier-module changes and the owner's existing service, artwork and other uncommitted files remain in the working tree. No blanket reset, source rebuild, dependency replacement, deployment, commit or push was performed.

The public cream/forest/lime aesthetic, existing motion, artwork motifs, workspace panels, review/confirm forms and responsive layout conventions remain. Financial actions continue through the existing billing implementation. No hosted database operation, live QA record, real email, payment fabrication, cloud configuration or secret upload was performed. The isolated browser server used synthetic credentials, disabled workers and blocked external requests; it never loaded `.env.local`.

The owner's Module 03 result completes its SQL metadata checkpoint. It confirms expected grants/RLS/search paths, zero ownership rows and three retained legacy requests. Hosted signed-in/provider acceptance is still separate; Module 03 is not represented as fully production-verified.

## Product behavior

The active Founder Console Template products tab now supports Add Template, controlled draft/edit forms, search, category/status filters, bounded server pagination, and draft/published/sale-enabled/archived records. Fields include immutable unique slug, title, description, category/collection, INR input stored as integer paise, editable-layout count, dimensions, Canva requirements, optional motif artwork, public thumbnail/gallery, licence version/terms, private rights review/confirmation and private Canva delivery link.

Save, publish, enable sale, disable sale, unpublish, archive and eligible hard delete are separate reviewed actions. Creation always starts unpublished and nonsale. Enabled sale requires active publication, valid delivery, confirmed rights, rights notes and buyer terms. Unpublish/archive atomically disable future sale. Archive retains assets, invoice history and entitlements. Hard delete rejects archived or referenced records and allows only an unpublished, nonsale, unreferenced draft. Deletion retains audit/operation history.

Slug locks, row locks, revision checks and actor/request-key idempotency protect retries and competing edits. Reusing a key with changed input fails. A stale editor retains its draft and prompts review; discarding explicitly loads the latest record. Editors and selected uploads stay mounted across ordinary workspace navigation, filters, pagination and refresh. Confirmed auth denial clears protected record state. Financial snapshots and existing buyer delivery checks remain authoritative.

Server pages contain at most 12 product rows; the existing RecordPages display preference also applies inside each returned batch. The server caps RPC requests at 40. Visited editors remain cached in session memory so navigation does not erase drafts. Private drafts are not written to browser storage.

Public previews use existing `/media/` artwork or the new explicitly public `northfield-template-previews` bucket. Upload requires founder/MFA, explicit confirmation, image signature/type validation and a 5 MiB limit. Stable upload keys permit the same bytes to retry; different bytes under the same key fail. Upload audit failure triggers compensating removal. Draft uploads become publicly accessible immediately and must contain only approved preview artwork. Private Canva delivery stays in `billing_assets` and is excluded from public output. Unused uploaded previews are retained; automated orphan cleanup is not part of this module.

## Architecture and active consumer mapping

| Active surface | Implementation and authoritative source |
| --- | --- |
| Founder Template products | `routes/console.tsx` → `components/app/TemplateProducts.tsx` → existing `/api/billing` |
| Founder read/filter/paging | `billing.server.ts` → `billing_action(list_products)`; private founder/MFA projection includes delivery for management |
| Product mutations | `billing-contract.ts` + `template-products.ts` validation → server founder/MFA check → SQL founder/MFA + revision/idempotency checks |
| Preview upload | `/api/billing?founder=1&preview=1` → scoped service-side storage upload + `record_preview` audit |
| Public catalog | `public.billing_catalog()` explicit published/nonarchived projection → `studio.server.ts publicMarket()` and `/api/catalog` |
| Browser catalog refresh | `lib/use-catalog.ts` parses the same rich public product schema |
| Market listing | `routes/market.tsx` uses live products, categories, collections and prices |
| Detail | `routes/market_.$slug.tsx` resolves the live slug; hidden/missing returns 404; thumbnail/gallery retain existing preview dialog |
| Collections | `routes/market_.collections.$slug.tsx` selects live collection_slug records, including newly created collections |
| Homepage highlights | `routes/index.tsx` maps live products with `productPresentation`; new products are eligible for the existing four highlights |
| Animated product cards | `TemplateRevealCards.tsx` refreshes full current presentation; `ProductArtwork.tsx` selects public thumbnail or existing ArtCover motif |
| Selected cart and client Orders | `demo-session.ts` accepts valid new slugs; active `LiveCheckout.tsx` resolves them from live catalog and retains authoritative checkout price review |
| Header cart badge | `SiteHeader.tsx` counts selected slugs, including newly created products |
| Historical buyer delivery | Existing `billing_asset` entitlement checks and Library flow, unchanged; archive retains referenced assets |

The existing `billing_products`/`billing_assets` remain the sole catalog and delivery records. No parallel catalog was created. `studio_catalog` continues composing the updated billing projection. The old inactive FounderBillingLive market configuration branch is not mounted; SQL rejects its legacy `configure_product` action. Existing financial actions delegate to the preserved Module 03 billing wrapper and prior chain.

Configured database failures propagate as unavailable states/errors and cannot fall back to hidden fixture products. The no-configuration development fallback remains explicit and sale-disabled. Cart loading/failure states offer retry and preserve selections. An unavailable selected slug can be removed. Full in-dashboard marketplace extensions remain Module 07 work.

## SQL and data changes

Run [manual file 21](../manual-sql/21-template-products.sql) once, then [read-only file 22](../manual-sql/22-template-products-validation.sql) after success. [Exact SQL Editor instructions and expected fields](../manual-sql/TEMPLATE-PRODUCTS.md) describe dependencies, transaction boundaries, rollout and failure handling. Canonical migration is [20261216100000_template_products.sql](../frontend/supabase/migrations/20261216100000_template_products.sql); its SHA-256 equals file 21, `9B32F98CEE3D62AE45616398DC3835B87EA277C8D7F577BB6000356256287ADE`.

The transaction adds 17 product metadata/lifecycle columns, private RLS-protected operations, a restricted image helper, public-safe catalog output, product RPC actions and public-preview storage configuration/policy. Public mutation execution is authenticated-only; every product action independently checks verified founder assignment and MFA. Private tables and preserved RPC implementation deny direct browser access. Definer functions have empty search paths. The existing guarded local MFA adapter remains intact.

Migration backfill copies presentation fields from the existing source for the six known slugs. It does not replace product rows or change existing titles, prices, published/sale flags, terms, licence versions or delivery assets. Existing sale approvals initialize the new rights-confirmed boolean. New rows default to unpublished. No product is automatically enabled for sale. Existing invoices, entitlements, accounts and memberships are retained.

File 22 expects 17 columns, private operations RLS, denied direct product/asset/operation access, denied anonymous mutation, allowed authenticated RPC/public catalog execution, denied preserved-function execution, zero public private-field leaks/hidden products, valid publication/sale counts, the public 5 MiB preview bucket and one restrictive bucket policy. Existing six prices/publication/sale values and both function configurations are returned for review. Owner-created historical products with incomplete metadata may require a focused forward correction, not an automatic seed rewrite.

## Local validation

- Full `npm.cmd run test -- --maxWorkers=2` passed **253 tests across 51 files** before the additional read-only SQL validation assertion.
- Focused new product SQL/API/UI checks passed 13 tests across 3 files; relevant existing integration checks passed 19 across 5 files.
- Final expanded product SQL replay passed **6 tests**, including the owner's file 22 expected result. Typecheck and lint passed after the final source cleanup.
- Final product API/UI and Studio API checks passed **12 tests across 3 files**, including an explicit configured-catalog failure/empty-result regression that cannot restore fixture products or expose the server credential.
- Final typecheck, lint and production build passed after stopping the isolated browser server. The final build log is `frontend/.northfield/module-04-final-build.log`. Existing Vite dependency/chunk notices remain nonblocking; no dependency/configuration replacement was introduced for them.

PGlite replays the actual migration chain through Module 04. Tests cover anonymous/client/founder-AAL1 denial, draft creation, unique slug, same-body retry, changed-body/stale rejection, invalid public media/private link rejection, rights-gated sale, safe dynamic public fields, bounded archived reads, safe hard delete, blocked legacy mutation and owner validation metadata.

A local invoice created before a price/terms edit retained its amount and accepted terms. A synthetic local entitlement isolated the archive check without inventing a hosted bank payment: the entitled buyer still received the retained delivery link after archive and an unpaid other buyer was denied. Existing payment/reconciliation/refund/notification suites passed in the full run. This does not claim a newly verified hosted payment workflow.

Mocked API tests verify founder/MFA guards, bounded management reads, media/link validation, invalid image bytes and retry-safe public storage uploads. Component tests verify background-version draft retention, explicit discard, separate lifecycle controls and cart handling of a new slug without source fixtures.

## Browser evidence

An isolated built Node server on loopback port 4186 used in-memory PGlite and actual installed SQL RPCs. Synthetic founder/client identities and blocked external requests kept the run independent of hosted Supabase and mail providers.

Using the ordinary UI, the founder created `local-new-retail-pack` with a new Retail category/collection, saved, published and enabled sale. Its initial draft detail returned 404. Public catalog returned the new metadata and 12,300-paise price without private fields. Market, collection, homepage, detail and the signed-in client's Orders/cart resolved the new slug without a hardcoded entry. The founder then disabled sale, unpublished, republished and archived it; both unpublished and archived detail returned 404.

Founder products, Market, new detail and new collection passed **20 measurements** at **320/390/768/1024/1440 px**, all HTTP 200 and zero document horizontal overflow. Expanded editor passed five further measurements at those widths. Editing an existing synthetic-local pack updated title, price to 13,050 paise and thumbnail in the public projection. A subsequent unsaved title survived Overview → Template products navigation and Refresh products. No hosted price was changed.

- [Lifecycle and responsive results](../frontend/output/playwright/module-04/results.json)
- [Editor, public price update and retained draft results](../frontend/output/playwright/module-04/editor-results.json)
- [Phone editor](../frontend/output/playwright/module-04/editor-390.png), [tablet editor](../frontend/output/playwright/module-04/editor-768.png), [laptop editor](../frontend/output/playwright/module-04/editor-1440.png)
- [New-product client cart](../frontend/output/playwright/module-04/new-product-cart-1440.png)

Public Market/detail/collection screenshots were refreshed after heading animations settled at phone/tablet/laptop widths. The final laptop detail/collection measurements were both HTTP 200 with zero overflow. Keyboard focus reached Skip to content with a solid visible outline under reduced-motion emulation. At a touch-emulated 390 px viewport, tapping Add to cart selected the expected pack. [Final interaction results](../frontend/output/playwright/module-04/final-results.json), [settled detail](../frontend/output/playwright/module-04/settled-detail-1440.png), [settled phone Market](../frontend/output/playwright/module-04/settled-market-390.png).

One screenshot run timed out and its browser closed; a fresh browser completed the remaining captures and interaction checks. The final console reported only blocked external theme-artwork requests from the intentional external-request guard. These synthetic checks do not prove third-party image availability. The isolated browser and port 4186 test server were stopped; the owner's existing port 4173 preview was left untouched.

## Acceptance and remaining gates

| Requirement | Evidence/status |
| --- | --- |
| Create/edit/publish/unpublish/sale/archive UI | Passed locally through built application and actual PGlite SQL |
| Dynamic new slug and authoritative price | Passed local catalog, homepage, collection, detail and client cart |
| CRUD authorization and invalid/stale/rights rejection | Passed local API/PGlite tests |
| Historical invoice/licence/entitlement preservation | Passed local chain tests; existing financial tests preserved |
| Existing themes and responsive layout | Existing components retained; 25 responsive measurements passed |
| Owner-hosted SQL application/metadata | Owner reported applied / metadata validation passed for files 21/22 |
| Hosted storage, signed-in CRUD and historical buyer acceptance | Pending authorized ordinary application checks |
| Real device, provider delivery and production release | Not established by local browser tests |

No Module 05 implementation or all-modules/launch-ready claim is included. No production deployment was performed.
