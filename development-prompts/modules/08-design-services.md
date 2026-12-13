# Module 08 · Northfield Design

> Build Northfield Design public pages and an org-scoped service pipeline. Read [shared platform contracts](../platform-contracts.md) and Modules 02–06. Blueprint pp. 3, 7–8, 10–12, 15–16, 18–19.

## Implement

- Build `/services/design` for café/restaurant promotions and menus, Navratri/Diwali and other festival creative, college/events, weddings/invitations and business graphics. Add filters and permission-cleared portfolio examples such as a labeled festival and café collection. CTA routes prospective customers into a service-specific `/start` lead and onboarded clients to Space requests. Show packages with creative count, dimensions/formats, revision allowance, delivery window, ownership/source delivery, copywriting/stock inclusions and quotes for additional revisions or urgent work. Keep simple adaptations and multi-format custom campaigns clearly scoped.
- Create a request capturing objective, audience, dimensions/formats, reference assets, brand files, copy and deadline. Attach files via Module 03. Console triages and returns a quote and versioned scope. Owner accepts the current quote explicitly. Freeze agreed price, revisions, rights, dates and deliverable format. If payment is required, create a design invoice and wait for verified payment.
- Maintain allowed transitions, actor, timestamps and reasons. Base flow is `requested` → `scope_confirmed` → `awaiting_payment` if applicable → `in_progress` → `awaiting_review` → `approved` → `delivered` → `closed`. `revision_requested` loops through work and another review. `cancelled` has documented authorized transitions, a reason and relevant refund terms. Preserve every scope and version. Version each draft, offer annotations or comments and track included revisions by accepted review round. Quote overage before it becomes billable. An approval binds to an exact current version and actor, with an audit record.
- Console can deliver final exports and agreed editable files through guarded storage. Space renders only explicitly shared drafts/finals in a mobile-friendly review panel, with file names, status, deadline, reasoning and client-safe feedback thread. Keep source material private and record permission before publishing derivative portfolio items. Enqueue notifications for quote, draft, revision, approval and delivery once per applicable event.

## Acceptance

- An org owner submits a brief and assets, accepts scope, clears a required invoice, reviews a draft, requests a revision, approves the newest draft and opens the final asset. A no-payment request follows the correct alternate branch.
- Stale approval and wrong-org actor fail. Duplicate feedback/approval and renewal of draft state preserve the version history. Overages, cancelled requests and rejected uploads leave a usable, accurate record.
- Touch and keyboard users can read a visual preview, compare versions, submit feedback and download attachments on all three device classes.
