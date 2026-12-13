# Billing and checkout — manual UPI

Applies Modules 06–07 and the shared platform contracts to the existing TanStack/Nitro app. The migration is `20261213080947_billing_checkout.sql`, after founder operations. All money is integer paise and INR. The founder confirmed the existing six template prices and supplied `dhruvkhirsariya590@oksbi`, recipient **Dhruv Khirsariya**.

## Connected flows

- Public `/api/catalog` exposes published prices and sale terms, never delivery links. Product detail, gallery cards and cart consume those prices. Local storage keeps only the selection; it does not establish an order or payment.
- Signed-in checkout prices and snapshots the cart in Postgres, returning an invoice UUID and unique invoice number. Matching open carts are reused; uncertain request retries use stable actor-scoped keys. Request keys cannot be reused for a different payload. New invoices are rate limited per buyer.
- Invoices freeze line prices, license/policy terms, recipient, amount, currency and expiry. Checkout displays these records on mobile/tablet/laptop. Manual copy-and-pay works without a QR or same-device intent. No QR was fabricated: bank QR and UPI intent stay unset until approved bank configuration is available.
- Buyers explicitly review and submit a UTR. Each attempt is preserved. It grants no delivery access. Rejected attempts can be corrected; expired invoices ask the buyer to contact the studio. Existing bank transfers require founder reconciliation even if instructions are paused or changed.
- MFA-verified founders independently enter the bank credit identity, observed amount, recipient and bank date, with an affirmative bank confirmation and reconciliation reason. One locked transaction reserves the unique merchant credit, verifies the invoice, fulfils once, grants pack access and records audit/outbox events. A failed fulfilment rolls back the credit too. Reusing a credit on another invoice fails. Late credits require a deliberate exception.
- Client Space orders/library and founder orders/billing use real database records. Actual private Canva URLs are returned only after rechecking an active buyer entitlement. Unpublishing stops new purchases but preserves existing eligible delivery. Purchased terms come from invoice snapshots.
- Founder project quotes freeze a published scope revision, amount and terms. Only an organisation owner can accept a current quote; acceptance creates one canonical invoice. Members cannot accept quotes or see organisation invoices. These are one-time project payments, not recurring subscriptions.
- Founders record refunds already executed through their bank. The application does not send money. Amounts are capped against the verified invoice. Template refunds allocate entire frozen-price pack lines; partial invoice refunds revoke only selected sources. Other valid purchases continue to grant access. Project refunds record cash history without silently changing delivery/hosting.

## Sale readiness

All six products begin with **paid sales disabled**. Covers are existing concept artwork; no actual Canva delivery templates or license/refund terms were invented. In Founder Console → Template products, provide the actual private Canva template URL, a policy version, license/support/refund terms and rights/asset requirements, then explicitly review and enable a pack. This is required before accepting money for that pack. Leaving the link blank preserves a previously stored URL. Disabling or unpublishing never deletes purchase history.

The full application requires verified login; payment approval/refunds require current founder assignment and MFA in both HTTP and SQL. No service key is used for commerce actions. Private tables enable RLS, revoke browser grants and are reachable only through narrow identity-checked RPCs. Bodies have bounded size, strict schema and same-origin protection. Responses and asset URLs are private/noncacheable. Failed evidence does not reserve any real credit.

## Follow-up scope

Recurring service plans, renewal period arithmetic, reminder/expiry jobs, automatic delivery of the transactional outbox, private receipt uploads, downloadable tax invoices and long-history pagination remain separate implementation work. The existing Subscription preview is not a live subscription ledger. No automatic debit/gateway, bank verification API or money movement is implied. The billing outbox is queued atomically and is not yet dispatched by the communications worker.

## Validation

PostgreSQL tests use the exact migration with synthetic products/accounts: authoritative pricing, frozen snapshots, duplicate carts/keys, buyer isolation, owner-only quotes, wrong/reused credits, duplicate verification, late payments, fulfilment rollback, rejection history, partial/full refunds, alternate entitlement sources and purchased terms after unpublishing. API tests cover session/MFA, origin, extra client prices, size, explicit bank confirmation, private delivery responses and exact decimal conversion. Browser fixtures validate layout and form interaction separately; they do not establish a real financial transaction.

Apply the migration inside a transaction after explicit deployment approval. Never mark a real invoice paid merely to populate a dashboard or demonstrate library access.

### Deployment checkpoint — 13 December 2026

The founder approved applying this migration. The first SQL execution was stopped at Supabase's pre-execution RLS detector, which did not recognise the dynamic RLS loop. That loop was replaced with explicit per-table RLS/revoke statements; all ten PostgreSQL billing tests passed again. The final transaction is also saved locally in ignored `.northfield/billing-explicit-rls.sql` for copying into SQL Editor.

The native dashboard automation then timed out. The user connected the Supabase integration, and deployment completed through its migration API. Confirmed migration history: `20261213080947 billing_checkout` and `20261213081250 billing_query_indexes`. Local filenames mirror those remote timestamps. Older foundation migrations were applied manually before the connector was available; reconcile that baseline history before a future blanket CLI push.

Live `/api/catalog` returns six packs, all paid sales closed by default. Anonymous calls to the billing read/action/asset RPCs return 401/42501. All 14 private billing tables have RLS enabled and neither browser role has table access. Missing billing foreign-key/query indexes were added; the final performance advisor reports no missing billing foreign-key indexes. Newly created indexes naturally still have unused-index informational notices.

A hosted PostgreSQL transaction exercised synthetic founder/buyer identities, MFA checks, authoritative pricing, cart reuse, buyer isolation, unpaid delivery denial, evidence submission, amount mismatch rejection, single fulfilment, buyer delivery and refund revocation. It rolled back all synthetic records and product changes. Afterwards there were zero invoices, credits, refunds, enabled packs or leftover smoke-test users. No real bank transfer or refund was performed. Sequence values may advance during rollback tests; gaps are not paid invoices.

The application passed 64 automated tests, TypeScript, lint and a production build. Synthetic browser flows covered cart creation, review-before-reference submission, founder credit reconciliation, orders and library at 320, 390, 768, 1024 and 1440px. A browser UTR pattern warning was corrected; the final build passed the complete interaction again with no validation warnings or uncaught browser errors.

### Advisor review

The private tables deliberately have no browser RLS policies and no browser table grants: all access is through the narrow, identity-checked RPCs. The [no-policy informational findings](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy) are intentional deny-by-default behaviour. The [anonymous](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) and [authenticated SECURITY DEFINER warnings](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) reflect the designed public catalogue and permission-checked transactional API. Their search paths are fixed, grants restricted and authorization exercised in tests. They must remain reviewed when those functions change.

Pre-existing launch follow-up: [Supabase leaked-password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) is disabled. Billing deployment did not modify Auth settings. Other older delivery tables still have foreign-key index recommendations outside this billing migration.

