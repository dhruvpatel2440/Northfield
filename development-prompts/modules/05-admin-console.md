# Module 05 · Northfield Console

> Build the founder console using [shared platform contracts](../platform-contracts.md) and Modules 02–04. Blueprint pp. 11–12, 15, 17, 19. Introduce the shell and core operations here. Modules 06–09 implement the specialized queues and actions.

## Implement

- Provide admin-only navigation and overview for active clients, actionable tasks, pending payments, upcoming meetings and MRR. Build an inbox for new leads and overdue follow-ups. Mark real data time range and time zone. Use filters, pagination, meaningful default sorts and compact list/detail layouts for tablet and phone.
- CRM manages source, contact, status, next follow-up, proposal outcome and internal notes. Keep separate status timestamps for qualified, accepted and first paid. Convert an accepted proposal into a new or selected organization, project and initial milestones. Scope and key the conversion to avoid duplicate orgs, projects or email invitations on retry. Review invite recipient and intended role before dispatch.
- Manage organizations, client invitations, project status, websites, milestones, deadlines, tickets, private notes, client-visible updates, documents and deliverables. Use explicit publish/share controls. Manage portfolio content and permission/attribution metadata, publish and unpublish, and moderate likes if enabled.
- Integrate design queues/quotes/drafts, product publishing/orders, plans, invoice reconciliation and refunds, meeting confirmation, broadcast-free transactional email status/retries, merchant config and audit history. Scope and validate all mutations on the server. Keep sensitive settings restricted and record attributable changes. Provide export functions only for authorized workflows and minimize fields.
- Implement consistent reporting definitions. MRR equals monthly-equivalent active recurring service prices at the chosen as-of time, with annual fees divided by 12, and excludes setup and template sales. Use accurate paise calculations and a stated rounding rule. Cash collected equals verified credits in the period minus recorded refunds in that period. Keep projected, invoiced and cash amounts distinct. Conversion is accepted paying leads divided by qualified leads with a shared cohort and date convention. Show undefined or empty metrics clearly rather than fabricating zero-denominator results.

## Acceptance

- An authorized founder can qualify a lead, convert it once, create/invite a client, publish a project update and review their outstanding operations. Non-admins cannot open admin screens or execute their actions.
- Verify MRR, cash and conversion with small known fixtures for annual/monthly plans, unpaid invoices, template sales, refunds and period boundaries.
- Verify high-impact mutations with a review step, clear success status, retries without duplication and restricted audit history that identifies the actor. Key queues retain usable view/edit actions at phone and tablet sizes.
