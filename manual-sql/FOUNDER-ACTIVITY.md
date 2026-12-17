# Module 11 — founder activity owner SQL and coverage

Prepared 17 December 2026. No hosted SQL, live audit data or credentials were inspected by the agent. Module 10 file 34 metadata passed by owner report; file 33 is inferred applied. Its zero inbox rows and 24 retained email events need no cleanup/backfill/resend.

## Exact SQL Editor sequence

Dependencies: the installed identity, primary workspace/assignment audit, project/founder, file, billing, meeting, design, care, lead, studio, product and notification migrations through Modules 01–10. In particular `20261216080000_workspace_assignment_audit.sql` and files 33/34 are prerequisites. Do not repeat older SQL.

1. Open the **existing Northfield Supabase project → SQL Editor → New query** under the normal project-owner database role.
2. Paste the **complete** [35-founder-activity.sql](35-founder-activity.sql), from `begin` through `commit`, and Run once. This matches canonical `frontend/supabase/migrations/20261217110000_founder_activity.sql`.
3. Expected: **Success. No rows returned.** It adds a private read projection, future-gap table/capture, ordered indexes, narrow RPCs and the existing local-only adapter extension. It does not insert historical logs, accounts, payments, jobs or test fixtures. If it fails, stop and return the complete error; don't run fragments or delete history.
4. Only after 35 succeeds, run the complete [36-founder-activity-validation.sql](36-founder-activity-validation.sql) in a fresh SQL Editor query. It is read-only. Return its complete JSON result before hosted installation is claimed.

| File 36 field | Expected |
|---|---|
| gap_rls | true |
| private_table_access, private_view_access, private_execution | 0 |
| anonymous_activity, service_direct_activity | false |
| authenticated_activity | true; RPC still independently requires founder + MFA |
| anonymous_auth_writer, authenticated_auth_writer | false |
| service_auth_writer | true; only the narrow fixed-outcome writer |
| append_only_trigger | true |
| capture_triggers | 11 (five gap hooks and six source-role hooks) |
| activity_indexes | 13 |
| local_adapter | true |
| duplicate_events, duplicate_gap_keys, unsafe_gap_fields | 0 |
| functions | founder_activity and record_auth_activity; SECURITY DEFINER true, configuration `search_path=""` |
| future_gap_rows | Usually 0 immediately after installation; future facts and immutable source-role context add rows |
| retained_founder_rows | Existing count, informational; source rows remain intact |
| available_activity_rows | Existing projected histories plus new gaps; informational, not expected zero |

The validation returns counts/configuration, not actor identities, raw histories or private fields. Applying SQL Editor files does not itself register a CLI migration-history entry; don't later replay the same migration through CLI.

## Coverage matrix

The view reads original retained rows with original timestamps. Six future-history hooks retain only actor-role context for billing/design/meeting/care/lead/studio source rows. Context enriches the original event and is excluded as a separate business item; role changes cannot rewrite that recorded role. Existing history is not backfilled with guessed roles. It does not materialize/rewrite historical events. One stable namespaced source key identifies each row. A business request may legitimately create distinct facts (for example payment verified and care term activated); the list does not collapse those into one fictitious state.

| Activity | Source reused / new capture | Historical and attribution limits |
|---|---|---|
| Client/contact, organisation, project, milestone, published update, founder support reply, website changes | Existing founder_audit | Actor and request key retained. No old before/after payload is invented. Existing local-MFA read traces are omitted from this business feed, retained at source |
| Client feedback, approval, support opening/comment | Existing space_operations | Only action, target, org, verified actor, request key and creation time projected; body/input/result payloads aren't exported |
| Invoice/quote, payment attempts, verification, rejection, refunds, legacy product configuration | Existing billing_events with invoices and matching operation correlation where retained | Operation result means the business action committed; a saved rejection is not a verified payment. Historical actor role/correlation may be unknown |
| Template product create/edit/publication/sale/archive/delete | Existing product_operations | Preview storage paths deliberately omitted; product slug is safe target metadata |
| Care offer/acceptance/activation/renewal/grace/expiry/cancellation | Existing subscription_history; plan catalogue changes from subscription_operations | Scheduled actions retain null actor/System; roles/correlation unknown when not recorded. Initial seeded plan versions aren't presented as invented user actions |
| Design request/scope/quote/payment/draft/revision/approval/delivery/closure | Existing design_history | Echo founder_audit design rows omitted from projection; original rows remain. Brief/body/snapshot/file paths aren't projected |
| Meeting creation/invitation/response/schedule/cancel/complete/notes operation | Existing meeting_history | New UUID client attribution where retained; legacy role may be unknown. No agenda, note text, reason, email or Meet URL exported |
| Leads | Existing lead_history | Echo founder_audit lead rows omitted. Original timestamps/actors retained; private notes/details excluded |
| Portfolio, intake settings, aggregate analytics | Existing studio_history | Echo founder_audit studio rows omitted. Only typed target/action and safe organisation ID; raw before/after JSON excluded |
| Owner primary-workspace assignment | Existing workspace_assignment_audit | Database operator role retained; Auth actor ID unavailable and not invented |
| Auth account creation/verification/email/profile change | **Future** Auth table trigger | System/known database actor and target UUID only. No profile/email values, password hashes, provider secrets or raw metadata copied |
| Membership grant/change/removal and primary mapping | **Future** transactional triggers | Current actor/role and safe role flag. Old grant/profile transitions absent from retained sources remain unavailable. Duplicate founder add/remove-client echo omitted when the same transactional grant fact exists |
| Client file readiness/removal/publication state | **Future** transactional trigger; founder file actions remain in founder_audit | File UUID/state/publication only; no filename/path/content in broad log. No invented historical client file transitions |
| Email retry controls | Existing founder_audit | Existing retry action, actor and correlation remain |
| Email transport state transition | **Future** transactional trigger on actual state change | System actor and state only; no raw email/provider response, recipient address or private URLs. State is transport state, not inbox read state |
| HTTP auth login/signup/verify/recovery/resend/password/logout/MFA/callback outcome | **Future** fixed server metadata through service-only record_auth_activity | Endpoint acceptance/rejection/error, random server correlation and trusted known successful actor only. Rejected/error attempts have no actor/email/IP. Historical HTTP outcomes unavailable. Best effort; see below |

## Authentication and failure semantics

Database gap writes occur in the originating transaction. A failure rolls back that change, including access changes. Original money/publication history writes retain their existing atomicity. The source read projection cannot change domain state.

HTTP authentication/provider outcomes cannot share an atomic transaction with this separate database audit write. The server records **endpoint outcome**, which does not prove account existence, final email delivery or a paid state. Recovery/resend remain enumeration-safe. It does not read/copy request bodies, passwords/OTP, MFA setup QR/secret, cookies/tokens, response bodies, email/IP or provider error text into audit metadata. Actor UUID is used only when trusted successful handling retained it; otherwise it is explicitly unattributed. Rejected/error actor IDs are discarded again in SQL.

The existing server `SUPABASE_URL`/`SUPABASE_SECRET_KEY` configuration supplies the narrow writer; no new secret is requested or uploaded. Missing SQL/configuration, transport failure or a conflicting correlation returns an **audit-unavailable** condition. The original authentication result/cookies remain authoritative, with `X-Northfield-Activity: unavailable` as operator-visible response metadata; a successful login is not falsely reported as failed. Historical/outage gaps are not replayed or fabricated. This remains a disclosed coverage limitation rather than a claim of lossless external-auth auditing.

## UI, access and paging

The existing `/console?tab=audit` page keeps **Studio activity**, current panels, record typography, statuses, themes and navigation. Category, actor/client, organisation, result, date-range and target filters precede server pagination. From/Through controls display IST; storage/cursors use UTC instants. Search is literal over safe action/category/source/target metadata, not private text. Workspace/account option lists cap at 100; IDs on rows can filter additional records. Client filtering uses current memberships plus actor/target UUID, not a reconstructed historical roster.

Default page size 20, maximum 50. Ordering is timestamp plus stable source ID, with a returned upper bound and before cursor. Newer arrivals normally remain outside that traversal. It is not an exported MVCC snapshot across HTTP calls: changing source/permissions and a transaction committing late with an earlier reserved timestamp can change matches. Refresh restarts paging while retaining filter drafts. Actor role/correlation show unknown/not retained where the source lacks them.

Opening an event rechecks founder/MFA and its source, resolves a typed safe target, then uses same-workspace `?tab=…&activity=<event key>`. A current source-record context appears above its existing tools. Existing unrelated filters/drafts remain. Unknown/deleted targets explicitly show unavailable while the source event is retained. A real Recent activity preview replaces the prior demo-backed preview; the complete list lives in the existing Activity log tab. Founder reporting and the original founder_workspace/audit source remain intact.

No public/client read access, browser inserts/updates/deletes, log edit/delete controls or service direct-read grant is added. The supplementary table rejects UPDATE/DELETE. Existing source retention rules remain; ordinary founder APIs do not edit those histories. DB owners can deliberately migrate source history outside the UI, so this is not a cryptographic tamper-proof audit system.

## Hosted acceptance and forward fixes

After matching owner metadata and the normal owner-managed application release, verify signed-in founder/MFA filters, paging, read-only behavior, current record navigation, and real recent activity using authorised records. Real test email, hosted synthetic account/payment/data or credential/provider changes need explicit owner approval first. Local PGlite/mocks do not prove deployed sessions, provider delivery or independent PostgreSQL-session concurrency.

If file 35 fails, preserve its transaction boundary and return the error. For an issue after success, prefer a reviewed additive forward fix. Do not drop history, disable append-only safeguards, restore broad grants or replay earlier migrations automatically. Module 12 remains separate and has not begun.
