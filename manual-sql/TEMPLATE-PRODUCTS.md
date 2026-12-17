# Module 04 manual SQL

Status on 16 December 2026: file 21 is owner reported applied and file 22 is owner reported metadata validation passed. Every expected metadata field matched, including all zero integrity/projection counts. The six existing packs remain published with sale disabled. Do not rerun completed files 21/22. The instructions below document the original application sequence. Hosted upload and signed-in workflow acceptance remain pending. No remote SQL was executed by the agent.

## Dependencies and order

Use the existing Northfield Supabase project. Existing billing/studio/subscription migrations and the approved Module 01–03 migrations must already be installed. The owner's successful file 20 result confirms the latest Module 03 boundary. Do not rerun files 01–20 or historical migrations.

1. Open Supabase **SQL Editor**, create a new query, and paste the entire contents of [21-template-products.sql](21-template-products.sql), including `begin;` and `commit;`. Run once using the project's administrative SQL Editor role.
2. Expect successful completion, normally **Success. No rows returned**. The whole file is one transaction. If it errors, send the exact error before retrying or running file 22. Do not run only selected statements or repeat a successfully committed file.
3. After successful commit, create a separate query containing all of [22-template-products-validation.sql](22-template-products-validation.sql). This file only reads metadata and records.
4. Send the complete `northfield_template_products_check` JSON result. No delivery URLs, rights notes, account emails or credentials are selected.

Canonical migration: [20261216100000_template_products.sql](../frontend/supabase/migrations/20261216100000_template_products.sql). It is byte-for-byte identical to file 21. Run one copy only. Manual execution does not automatically register a Supabase migration-history entry.

## Expected file 22 result

| Field | Expected |
| --- | --- |
| product_columns | 17 |
| product_operations_rls | true |
| direct_product_write | false |
| direct_asset_read | false |
| direct_operation_write | false |
| anonymous_product_mutation | false |
| authenticated_product_mutation | true; internal founder/MFA checks still apply |
| anonymous_catalog | true |
| preserved_mutation_execution | false |
| public_projection_private_fields | 0 |
| public_projection_hidden_products | 0 |
| incomplete_published_products | 0 for the existing six known packs |
| invalid_sale_gate_products | 0 for valid previously approved sale records |
| public_preview_bucket | true |
| preview_file_limit | 5242880 |
| restrictive_preview_policy | 1 |
| functions | billing_catalog and billing_action, both security_definer true and configuration containing search_path="" |
| existing_products | Existing six slugs with their existing prices, published and sale_enabled values |

Compare `existing_products` against your existing intended settings. This file does not demand that all products be published or enabled for sale. If integrity counts are nonzero, send the result for a focused review. Historical owner-created products outside the six known slugs may need presentation completion; the migration does not invent their content or disable them automatically.

## What file 21 changes

It extends existing `northfield_private.billing_products` with presentation, ordering, rights confirmation, revision and archive columns. It copies the current frontend's descriptions, layout counts, motifs, dimensions, palettes and ordering into the existing six matching slugs. It preserves their titles, prices, publication/sale flags, assets, licence versions and terms. Existing `sale_enabled=true` records receive `rights_confirmed=true` to retain the prior explicit sale approval. New products default to unpublished and rights-unconfirmed.

It adds private RLS-protected `product_operations`, replaces the public catalog projection, and wraps the existing billing RPC with founder/MFA-checked product actions. Existing financial actions delegate to the preserved implementation. The old `configure_product` action is blocked so it cannot bypass revision checks. Public/private helper grants are restricted and definer functions use empty search paths.

The `northfield-template-previews` bucket is deliberately **public**, restricted to PNG/JPEG/WebP up to 5 MiB. Uploaded objects are public immediately, even before the product is published. Only upload approved preview artwork. Do not upload a purchased deliverable, private client material or a confidential full-resolution asset. The server checks founder/MFA and explicit public-image confirmation before upload. A restrictive bucket-specific policy denies direct browser storage operations; server-authorized uploads use the existing service credential locally on the server. Public image delivery remains intentional. [Supabase public bucket behavior](https://supabase.com/docs/guides/storage/buckets/fundamentals)

Private Canva links remain in `billing_assets`, excluded from public catalog output, and available to buyers through the existing entitlement-checked delivery path. No private delivery file is copied to the public bucket. Archive/unpublish disable future sale; archival retains purchase history and assets. Hard deletion is restricted to an unreferenced, unpublished, nonsale, nonarchived draft.

## Activation and remaining verification

The updated application expects the rich catalog schema from file 21. Apply and validate SQL before activating the new application build against hosted Supabase. Do not use old Founder product configuration clients after the update. No deployment or restart of the owner's existing preview was performed for this module.

After metadata passes, verify ordinary founder CRUD and buyer catalog/library behavior using owner-approved records. Hosted upload, provider behavior, simultaneous sessions and historical buyer access remain separate acceptance checks. Local PGlite/mocked storage tests are not hosted evidence.

This migration is additive and preserves existing financial records. There is no automatic destructive rollback. If a hosted mismatch appears, stop dependent actions, preserve the error/result and prepare a targeted forward correction. Do not drop product columns, delete audit history, remove the bucket or replay historical seeds as a rollback.
