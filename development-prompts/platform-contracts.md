# Shared platform contracts

Use these defaults across modules. If a repo already has an equivalent contract, document the mapping and update downstream consumers together. Route suffixes and state identifiers here are implementation choices derived from the blueprint.

## Surfaces and routes

| Scope | Routes |
| --- | --- |
| Public | `/`, `/work`, `/work/[slug]`, `/services/web`, `/services/design`, `/market`, `/market/[slug]`, `/pricing`, `/book`, `/start`, `/about`, `/legal` and individual policy pages |
| Authentication | `/login`, plus sign-up/verification, callback, reset, invite acceptance and account recovery routes |
| Space | `/space` resolves the requested authorized area. Use `/space/[orgSlug]/{websites,projects,design,meetings,files,communications,billing,support,analytics}` for client work, and `/space/library` and `/space/orders` for personal purchases. Reserve `library` and `orders` as organization slugs. |
| Console | `/console`, `/console/{leads,organizations,projects,design,market,billing,meetings,communications,portfolio,settings,audit}` and scoped detail pages |

Use real Next.js links and route transitions. Public URL filters are shareable. Return a readable 404 for unpublished slugs and private IDs outside the active authorization scope. Use a safe, allowlisted same-origin return path after login.

## Auth and visibility

| Actor | Allowed scope |
| --- | --- |
| Visitor | Published catalog, previews, portfolio and plans; guarded lead/booking submission; optional project likes |
| Signed-in buyer | Own order, checkout evidence and library; account-level profile only unless they also have a membership |
| Org member | Own authorized organization's projects, published updates, shared files/notes and feedback; see billing or make commitments only with owner permission |
| Org owner | Member capabilities plus onboarding, billing, scope and approval actions for the active organization. Public signup never assigns this role. |
| Founder admin | Server-assigned admin capability, separate from organization roles. Protected access to Console actions, with MFA for privileged work wherever supported. |
| Server dispatcher | Narrow capability for scheduled mail, renewal checks and provider callbacks, with scoped inputs and audit context. |

Determine the role and scope on every protected read and mutation using the authenticated identity and live rows. A URL slug, UI switcher, client metadata and user-submitted identifiers cannot grant access. A person may be both a buyer and a member. A tenant role doesn't inherit purchase access from another member. Hide internal notes and sensitive payment data at the query/policy boundary.

## Core records

| Domain | Records and major relations |
| --- | --- |
| Identity | `profiles` keyed to Auth user UUID, `organizations`, `memberships` unique on profile + org, `organization_invites`, and server-managed founder admin assignments |
| Sales and delivery | `leads`, `portfolio_items`, `project_likes`, `projects`, `websites`, `milestones`, project updates/approvals/feedback, `tickets` |
| Design | `design_categories`, `design_portfolio`, `design_requests` with org and assignee, `design_revisions`, quotes, approvals and deliverable links |
| Commerce | `template_collections`, `template_products`, `product_previews`, private `product_assets`, `orders`, `order_items`, `entitlements` unique by user + product, and entitlement source history tied to verified order items |
| Billing | `plans`, `subscriptions`, `invoices`, invoice line snapshots, `payments`, `refunds`, `credits`. Service and design invoices carry org scope. Market invoices resolve through buyer-owned orders. |
| Communications | `meetings`, `meeting_notes`, `communications`, `documents`, `notifications`, `email_events` and `outbox` |
| Governance | `audit_logs`, consent records, restricted merchant/system settings, scheduled job and idempotency records |

Use UUIDs, foreign keys, created/updated timestamps and scoped indexes for common status, org and due-date filters. Prevent inconsistent cross-org references on writes and in schema where feasible. Unique keys cover invoice number, provider/bank transaction identity as applicable, membership, entitlement and job/event IDs. Keep private fields out of public projections, including raw file keys, delivery URLs, internal notes and bank evidence.

## Mutations and errors

- Use validated typed server handlers or actions for forms, reads and server-side domain services. Authorize once per request and check ownership of every related record. The service role stays server-only and is reserved for narrowly scoped privileged work.
- For payable or eventful actions, return the canonical persisted ID and status. Use a stable client request ID for user retries where duplicate effects matter. Scope idempotency by operation and actor/resource. If a key is reused with different inputs, report a conflict. Use transactional invariants for final state, not request keys alone.
- Proposed normalized HTTP outcomes are `400` for validation, `401` for expired or missing auth, scoped `403/404` for authorization, `409` for stale state, `429` for throttling and retryable `503` for unavailable dependencies. Show actionable plain-language messages. Use field errors and request IDs without leaking internals.
- Record actor, scope, target, action, safe change metadata, timestamp and correlation ID in restricted audit logs when money, access, roles or publication change. Preserve invoice/order snapshots and financial event history. Put email events in the same commit as the underlying state where required.
- Store INR values as integer paise, with a currency field and server-generated snapshots. Store times in UTC and default meeting display and period boundaries to Asia/Kolkata. Keep end-exclusive date ranges explicit.

## Responsive and accessible interface

- Test widths 320, 390, 768, 1024 and 1440 CSS px, including tablet portrait/landscape and real Android and iOS touch. These are checkpoints. Use fluid spacing and typography between them.
- Phone layouts stack sections into one logical reading order. Use a clear nav toggle, reachable CTAs, visible form labels, safe-area padding and compact record lists. Tablet layouts use one or two columns as space allows; use a collapsed rail/drawer for private surfaces when needed. Laptops use full navigation, wider grids and desktop data tables. Give dense data an accessible compact view or a deliberately labeled scroll region.
- Use a WCAG 2.2 AA target, meaningful landmarks/headings, skip link, visible focus, predictable focus restoration, status text alongside colors and meaningful alternative text. Aim for 44 × 44 CSS px touch controls. Support keyboard navigation, screen readers, 200% zoom, reduced motion and touch equivalents for hover.
- Preserve copy, links, forms and app state if motions are skipped, blocked, reduced or unmounted. Tables, money inputs, file uploads, lightboxes and booking controls on touch get the same functional checks as desktop.
- Active routes handle loading, empty results, bad inputs, access/expiry failures and provider downtime. Use disabled/pending controls with accessible status feedback and a clear next action, and paginated views for long collections.
