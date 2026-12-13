# Module 04 · Northfield Space

> Build the private client experience using [shared platform contracts](../platform-contracts.md) and Module 03. Blueprint pp. 3, 11, 15, 18. Consume Design, Billing, Market and Meetings from Modules 06–09 as they come online.

## Implement

- Create the Space layout with current organization, profile, breadcrumbs, priority actions and visible workspace role. On laptops use compact side navigation, a status strip and a prioritized action list. Use a collapsible navigation on tablets and compact mobile navigation with project and billing shortcuts. Use accessible status labels, skeletons and empty/error states. Keep it free of persistent 3D.
- Onboarding starts with founder-created organization, project and invitation. Guide an invited client through profile completion and uploads for logos, menus and brand materials. Show confirmed scope and milestones once published. Separate owner actions from ordinary member actions using server checks.
- Implement overview (project progress, next action, site status, upcoming meeting, payment due), websites (live link, preview, domain and hosting status, renewal), and project detail (scope, deadlines, milestone timeline, shared updates, deliverables, approvals and feedback). Approvals refer to the displayed revision/version. Preserve request history and reject outdated approvals. Keep safe URLs and ensure unfinished or unset fields have useful empty states.
- Build shared file uploads/downloads, searchable shared documents and a client-visible communication log/messages. A private note stays private to authorized staff. Add ticket creation, comments and visible ticket states such as open, in progress, resolved and closed. Include basic site analytics only for configured sites with a permitted data source. Show the measured range and a reliable unconfigured state.
- Integrate design requests, comments and approvals, billing/subscription history, meetings and shared notes through their respective modules. Use `/space/library` and `/space/orders` for buyer-only accounts. Use intentional empty/staged states until a connected module is activated.

## Acceptance

- An invited owner signs in, uploads a logo, opens a project, submits feedback, records an approval and tracks a support ticket. An admin update becomes visible only when explicitly shared or published.
- Org switch changes the data scope across all routes and cards. Buyer-only and member sessions can navigate their available features. Tenant isolation and version protection hold under stale UI, direct URL entry and expired sessions.
- Opening a file, reading a milestone timeline, creating a ticket and finding billing or meetings remain straightforward through touch on phone and tablet and through keyboard on laptop.
