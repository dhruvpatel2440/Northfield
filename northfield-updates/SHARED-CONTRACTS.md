# Shared update contracts — apply to every module

These contracts supplement the current code and override outdated prototype assumptions only for the requested new behavior. Reconcile with actual HEAD before implementation; names of proposed fields/actions are suggestions unless already present.

## Identity and scope

- Public: published portfolio/services/catalog/plans only; no state-changing public submissions or checkout without verified identity. Preserve browsing, prices and current public layout.
- Client: own authorized workspace; no organization selector. Resolve membership from trusted server records. Verify identity and authorization on every read/mutation, including direct API/RPC access. Never trust browser-provided org ID, editable auth metadata or business name as authorization. If a supplied ID conflicts with resolved scope, deny it. Use buyer UUID for personally purchased packs; never share them with other org members implicitly.
- Founder: existing `founder_admins` authorization and production MFA; preserve guarded local-only bypass. Founder can select clients/organizations in admin operations. Keep owner/member distinctions for commitments and approvals; do not elevate existing members. Onboarding to an isolated new workspace needs a narrow transactional server path with idempotency and existing account/membership safeguards.
- Unassigned, incomplete-profile and ambiguous-membership states must be explicit, not cross-tenant fallbacks. No organization deletion or merging. Audit any remediation.

## Data and APIs

Use existing `src/lib/*-contract.ts`, `*.server.ts`, server routing and established RPC patterns. Validate request types, sizes and actions; retain same-origin mutation checks, request key, stale revision checks, safe error responses and no-store private responses. Proposed APIs should be added only when an existing endpoint is unsuitable. Store IDs as UUIDs (existing slugs remain where applicable), times as UTC and display IST; money as INR integer paise. Authoritative data comes from the database, never browser mock fixtures. Do not include private file keys, bank proof, delivery links, private notes or internal data in public projections.

## Financial invariants

One authoritative invoice snapshot per accepted checkout/quote; validate current sale availability and price server-side before creating invoice. Status transitions are constrained and auditable. Pending/submitted/rejected is not paid. Verify real credit independently (recipient, amount, reference, currency, date); handle duplicate, expired, mismatched and late payment safely. Transactional fulfillment must be idempotent: verified template order -> buyer entitlement; subscription -> paid term; project/design -> existing payment gate. Preserve refund allocation and history. Product/plan updates cannot rewrite previously accepted invoices. Do not automatically debit customers. No screenshots alone as proof of bank settlement.

## UI/UX acceptance

Use current route shells and components (`WorkspaceBoard`, `Panel`, `RecordPages`, `BillingForm`, existing form controls and status badges where appropriate). Keep established theme and existing animation behavior; scope any added styles to the feature. Preserve drafts, filters, selected files and scroll during navigation and refresh; no unnecessary full page reload. Retain current responsive navigation. Test 320/390/768/1024/1440 CSS px, keyboard/focus, touch, reduced motion, loading/empty/error/denied/retry states. Status colors require readable text/icons. Mobile layout stacks new panels in logical order; do not add horizontal overflow. Use authorized live data or explicitly labeled local fixtures only.

## SQL workflow and security

Read `AGENTS.md`; owner alone applies hosted SQL. Add migrations after current HEAD, never edit applied historical migration files. Reuse existing private schemas, table relations, policies, helpers, grants and function signatures when compatible. If SECURITY DEFINER is necessary, explicitly authorize actor and related records, use safe empty search_path and qualified names, restrict execute grants, and preserve RLS/privilege boundaries. No direct anonymous/authenticated writes to private commercial tables. Private proof and PDF storage scoped to permitted user/founder; no public URLs, use authenticated downloads or short-lived signed URLs. Include local schema replay, role tests and read-only owner validation (tables/columns/constraints/grants/policies/function signatures/integrity counts as relevant). Supply rollback/forward-fix plan; never automatically roll back financial history.

## Event and audit contract

Persist meaningful domain events in the transaction that changes state. Use stable unique event keys and recipient eligibility checks. Existing outbox remains email transport; in-app notifications are separate recipient-scoped projections. A sent/accepted/delivered email is not the same state as an in-app read notification. Audit only safe metadata: actor, role, scope, action, target, result, timestamp, correlation ID, minimal safe changes. No passwords, OTPs, tokens, full bank references, evidence URLs, raw email payloads or private notes in broad log views. Pagination must be bounded, deterministic and authorization-filtered before paging.

## Approval boundary

Do not infer new rates, tax details, plan features, plan duration semantics, provider credentials, exact merchant configuration or new hosting spend. Prefer current values. Record provisional assumptions and require owner approval for production policy changes. Use local synthetic data only; no live payments, emails, fixtures, secret access, deployments or destructive operations unless specifically authorized.
