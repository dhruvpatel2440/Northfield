# Module 12 implementation report — system PDFs

17 December 2026. Scope: **Module 12 only**. Local implementation is complete, subject to the owner SQL checkpoint and the release gates below. Module 13 has not begun. Module 11 file 36 metadata is owner reported successful; file 35 is inferred applied. No prior migrations need repeating.

Owner-result update — Module 12 SQL checkpoint passed: the owner supplied successful **38-system-documents-validation.sql** metadata; **37-system-documents.sql** is inferred applied. The authenticated-only `billing_documents` boundary, empty search path/security definer, private RLS/table/view/helper denials, guarded local adapter, three capture triggers, deferred payment capture, immutable guard, five indexes and four source FKs match expectations. Invalid snapshots, duplicate source keys, cross-invoice sources and unsafe configuration are all zero. **stored_documents=0 and legacy_invoices=2 are expected immediately after installation:** existing invoices were preserved without backfill. No repeat SQL, cleanup, contact reconstruction or payment fixture is needed. No agent-run hosted SQL occurred. Deployed signed-in/MFA downloads and real-record acceptance remain unverified; approved issuer legal/tax compliance is still a release blocker. Module 13 has not begun. This update supersedes earlier pending-SQL wording below.

## Result

The existing Client Billing, Subscription care invoices, Template Orders → Order history, and Founder Billing / Payment Verification now contain a Documents disclosure. Its download actions come from server eligibility, rather than trusting a client-side paid badge. The existing theme, navigation, responsive layouts, checkout, bank reconciliation, fulfillment, care remaining-days display, drafts, filters and file inputs remain in place. Downloading does not save, refresh or remount a financial form.

Five documents are implemented:

| Document | Authoritative source and meaning |
|---|---|
| Invoice | Immutable invoice issue snapshot, original contact/items/terms/amount/due time. Issued status and amounts are explicitly at issuance; this is never proof of payment. |
| Receipt | Exact matching independent bank credit and invoice fulfillment; pending/submitted/rejected evidence cannot produce it. |
| Subscription Confirmation | That invoice's fulfilled care cycle and its actual start/end, plus accepted contract terms. A later renewal/expiry does not rewrite the old term. Live days remaining remain in the workspace. |
| Template Purchase Receipt | Verified buyer/order, frozen line/license terms and matching entitlement sources. Historical purchase remains documented after refund revocation. |
| Refund Record | One reconciled refund source, amount, bank date and masked reference. It is separate from the unchanged original receipt. |

No quotation, meeting-summary or completion-report PDF was added. Existing quote behavior remains.

## Financial history and database boundary

Canonical migration: `frontend/supabase/migrations/20261217120000_system_documents.sql`; exact owner copy: `manual-sql/37-system-documents.sql`. A private RLS table holds immutable whitelisted document JSON, never a second payment ledger. Source FKs, source/type uniqueness and stable versioned UUID identities prevent duplicate snapshots. Invoice issuance captures immediately; a deferred payment trigger sees the completed transaction's credit, fulfillment, order sources and cycle. Refund capture uses its individual source. Failure/rollback leaves no successful document snapshot.

Historical invoices are deliberately not backfilled. Authorised downloads use retained invoice/credit/fulfillment/cycle/order records without inserting anything. Missing old billing contacts and original due times are identified as not retained; current profiles and current product prices are never substituted. A future refund of a legacy payment captures a separate historical-source document without inventing an original invoice snapshot. Existing records are not deleted or cleaned up.

`billing_documents` rechecks verified identity and current scope on **every** list/download. Client access follows existing invoice buyer or primary organisation owner rules; ordinary same-org members and other accounts are denied. Founder mode requires founder role and MFA, preserving the guarded local-only adapter. Anonymous/service direct RPC access, direct private table/view access and private helper execution are denied. Selected documents must still have an eligible authoritative source even when a stored snapshot exists. Historical access is independent of current paid care capability, but current account/organisation permission is still required.

Lists use bounded 20-row timestamp/ID keyset pages with explicit Older documents navigation. Local acceptance traversed 26 care documents including 23 separate partial refunds without duplicate/missing identities. Independent concurrent database sessions and hosted session behavior remain separate deployment checks.

## PDF generation

Pinned runtime `pdfkit@0.21.0` and development types `@types/pdfkit@0.17.7`; lockfile updated. Node generates PDFs directly, without browser screenshots, remote rendering, paid tools or email attachments. The existing Node architecture is retained. Node packaging traces PDFKit/font-engine package data through `nitro.config.ts`, and Vite leaves PDFKit external during SSR. This was necessary because the first built preview exposed missing Unicode trie assets; the repaired production build was then tested through actual downloads. See [Nitro's dependency tracing documentation](https://nitro.build/config/build).

The A4 design uses the existing Northfield wordmark, ivory/ink/lime, embedded static Inter/Space Grotesk derivatives and licensed Noto fallbacks. OFL notices, derivative names, font hashes and source provenance are retained in `src/lib/pdf-assets/`. Font data is embedded in a server-only module so runtime generation has no public font/storage URL dependency. PDFKit supports embedded fonts and selectable text; marked ActualText preserves logical text order after Indic shaping. See [PDFKit text](https://pdfkit.org/docs/text.html) and [marked-content documentation](https://pdfkit.org/docs/accessibility.html).

Layouts wrap long names and unbroken words, split long item terms across pages, repeat table headers, keep page footers and reserve whole document-note sections. The renderer uses only the selected snapshot, fixed issue metadata and pinned renderer version. Repeated generation produced identical bytes and SHA-256 hashes. Version `northfield-v1` must be retained for issued snapshots; future rendering changes require explicit version handling and new acceptance, rather than silently replacing issued history.

The authenticated GET endpoint `/api/documents` returns PDF content type, attachment disposition, a sanitised generated filename, SHA-256 ETag, private/no-store, no-referrer and nosniff. It does not expose proof screenshots, private notes/reasons, verifier identity, asset URLs, raw storage keys, full bank IDs or server credentials. A download does not write database state. Failures have an inline retry and denied access clears protected action metadata.

## Local evidence and acceptance

All data used here is local synthetic PGlite/mock data. The isolated built preview overrides the backend with an `.invalid` host, blocks external requests and disables mail/lifecycle workers. Historical QA scripts were not executed. No hosted query/migration, fixture, payment, email, policy/job/hook, secret upload, deployment or paid generation occurred.

| Acceptance | Evidence/result |
|---|---|
| Exact source amounts/status | Full migration replay exercises actual checkout/submit/independent verification/refund/purchase RPCs; validates frozen source amounts and receipt eligibility. PDF extraction checks document numbers and masked references. |
| No premature receipt | Pending/submitted invoice has Invoice only; verified credit + fulfillment required. Template and care have additional source checks. |
| Scope/MFA/guessed IDs | SQL/API and built-browser guest, other buyer, same-org member, revoked owner, guessed document and non-MFA founder denial; allowed owner/founder reads. |
| Stable history | Same snapshot/bytes on repeats; current catalog changes and refund revocation leave original receipt unchanged; expired care still exposes its original authorised confirmation. |
| Atomic/deduplicated capture | Trigger replay, immutable update rejection, source uniqueness, source FKs, rollback and narrow grants; owner metadata replay passed. |
| Unicode/long/multipage | Latin accents, Cyrillic, Gujarati and Hindi, 280-character unbroken name and 12 long item terms. Synthetic stress document has 13 pages; embedded fonts/ToUnicode/ActualText, logical Indic extraction, A4 bounds, all page numbers and repeated headers checked. |
| Visual rendering | Poppler invoice render plus PyMuPDF first/middle/last-page renders inspected. Invoice, receipt, confirmation, template receipt, refund and stress samples are clearly marked SYNTHETIC TEST. |
| Existing UI/downloads | Actual built-server invoice/receipt/confirmation downloads, existing care days, document eligibility, retry and denials; Client Billing 320/390/768/1024/1440, orders 390/1440, care 390/768/1440, founder billing 390/1440: 12 measurements, zero horizontal overflow. |
| Retained local state | Isolated widget tests retain surrounding payment draft and selected file through error/retry; document reads do not invoke billing save/refresh. Existing regression tests preserve tab/form behavior. |

Checks run from `frontend/`: typecheck, lint, production build; full regression **396 tests / 77 files** passed, followed by final focused **15 tests / 4 files** after the additional owner-scope/refund-pagination test and layout refinement. The final Indic ActualText refinement passed the **10-test PDF/migration replay**. Build/browser packaging checks are separate from unit tests. Evidence logs are task-local under `.northfield/module-12-*`; browser evidence is `frontend/output/playwright/module-12/results.json` and screenshots. The final checkpoint below records later validation, if any.

Synthetic deliverables under `frontend/output/pdf/module-12/`: `synthetic-invoice.pdf`, `synthetic-receipt.pdf`, `synthetic-subscription.pdf`, `synthetic-template.pdf`, `synthetic-refund.pdf`, `synthetic-multipage.pdf`; authoritative local source/checksum JSON, extracted text and rendered images accompany them. These are examples only, not business records or live receipts.

## Owner SQL and release gates

Run **37-system-documents.sql** once in the existing Supabase SQL Editor. Expected: **Success. No rows returned.** Only then run read-only **38-system-documents-validation.sql** and return the complete JSON. Expected security/integrity values and dependencies are in [manual SQL instructions](../manual-sql/SYSTEM-DOCUMENTS.md). Existing invoices are preserved; initial zero stored documents and a nonzero legacy-invoice count are informational. Do not backfill, seed, clean up or repeat prior SQL. File 37 and the canonical migration have matching SHA-256 `E18C387BD8BDD0846DF5FF67312C0E8D446C1606270E2F6DD3A0D1C289A89E83`.

The owner explicitly approved **existing Northfield Studio branding and Dhruv Khirsariya payee**, with legal/tax compliance pending. No legal entity/address/GST/tax rate/registration was invented. Documents clearly state they are not tax invoices. Approved issuer legal details and legal/tax compliance remain a **release blocker**, not a completed acceptance claim.

Supported embedded coverage is Latin/Greek/Cyrillic, Devanagari and Gujarati, not every Unicode script/emoji. Unsupported characters return an explicit accessible-document error rather than silently altering a name or showing missing boxes. Documents are selectable/searchable with logical ActualText; PDF/UA certification is not claimed. JSON is limited to 400 KB and generation to 150 pages; larger sources fail explicitly without truncation or financial changes. Reproducibility is checked on the current pinned font/renderer/Node stack; retain this version and verify byte hashes before dependency/runtime upgrades.

Hosted SQL application/metadata, deployed signed-in/MFA downloads and real existing-record acceptance remain pending owner execution and deployment. No live invoice or independent bank fact was manufactured to bypass this. `npm audit --omit=dev` reports one existing moderate `semver` advisory in the TanStack/Babel dependency chain; no PDF dependency advisory was reported and no broad unrelated dependency repair was applied.

## Files and preservation

New runtime files: `documents-contract.ts`, `documents.server.ts`, `document-pdf.server.ts`, `document-fonts.server.ts`, `pdf-assets/*`, `DocumentDownloads.tsx`, `nitro.config.ts`. Existing integration files: `Billing.tsx`, `Subscriptions.tsx`, `TemplateOrders.tsx`, `local-founder.server.ts`, `server.ts`, `vite.config.ts`, package/lockfile. Four focused test files, canonical/manual SQL, activation instructions and handoff/progress/status notes were added/updated. Website artwork, owner service edits and all prior uncommitted module changes remain preserved.

Branch: `codex/module-12-system-pdfs`. No commit/push/deployment. The owner's pre-existing preview on 4173 was not operated on. Only the isolated Module 12 helper/browser on 4194 is used for verification; cleanup is recorded in the final checkpoint. **Module 13 is not authorised and has not begun.**

## Final checkpoint

The final source passed **15 focused tests/four files**, typecheck and the production build after the ActualText refinement. Lint passed; `git diff --check` found no whitespace errors. The final built-browser replay passed all four integration screens, actual invoice/receipt/confirmation downloads, a care-request draft retained during download, eligibility/denial, retry and the same 12 zero-overflow viewport measurements. Its repeated receipt SHA-256 is `3194e69f27347e562b7f26a35d65ec894d8dc34fce7aa9ab2373490add61bb39` for this isolated fixture; this is not an expected hosted invoice hash.

All six final synthetic PDFs passed A4 bounds, page-footer counts, synthetic labels, source number/masked-reference checks, expected multilingual extraction and private-sentinel exclusion. The stress PDF retains logical Hindi spelling through ActualText. Final PNGs were inspected after regeneration. The first/middle/last-page renders and extraction results are in the sample directory. Browser downloads were generated by the built server, separately from these explicitly marked deliverable samples. A public-bundle scan found no renderer/font-module/private-fixture markers.

The isolated browser closed and the owned 4194 helper was stopped; no 4194 listener remained. No process on 4173 was stopped/restarted. Owner SQL 37/38 and legal/tax release approval remain pending. Root handoff, development progress and manual SQL status now point to this checkpoint; older “Module 12 not begun” entries are historical. No next module was started.
