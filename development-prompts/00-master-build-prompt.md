# Master build prompt

Act as the lead full-stack engineer for Northfield Studio. Implement the platform described below in the repository using the [shared platform contracts](platform-contracts.md) and the [module sequence](README.md#build-order). Inspect the existing workspace, preserve working code and follow its conventions. In a fresh workspace, begin with Module 00. Work through one module and its acceptance criteria at a time. When asked to build the entire platform, continue through the sequence and report any live credentials, content or founder decisions needed to finish production checks.

## Product

Northfield is an independent creative technology studio serving cafés, restaurants, local shops, salons, gyms, student organizations and other small businesses. Build five connected experiences.

| Experience | Outcome |
| --- | --- |
| Northfield Web | Visitors see relevant websites, landing pages, digital menus, catalogues and maintenance offers, then submit a brief or request a call. |
| Northfield Design | Customers request custom graphics, agree scope and pricing, review drafts and receive approved exports or agreed editable files. |
| Northfield Market | Buyers discover original Canva packs, submit merchant UPI payment evidence and access purchased products after verification. |
| Northfield Space | Invited clients track projects, websites, files, meetings, design work, support and billing. Buyers can also use their personal library without client membership. |
| Northfield Console | The founder manages sales, delivery, payment reconciliation, product publishing, meetings, communication and operations. |

Support a solo founder with capacity for two or three concurrent service clients and minimal initial spend. Prefer daily-use queues and one shared database. Keep automatic debit, gateway integrations, calendar sync, deep analytics and generalized workflow automation for a later release.

## Engineering direction

- Use Next.js App Router, React and TypeScript with semantic server-rendered or pre-rendered public content. Use Supabase Postgres, Auth and Storage, reviewed migrations, generated types and explicit security policies. Use Git for versioning. Evaluate the target runtime early and keep public pages indexable if the hosting decision changes.
- Use trusted server handlers for privileged actions, Postgres transactions for authoritative state changes, and a durable outbox for notifications. Use Brevo SMTP for Auth and the transactional API for application mail. Use manual Google Meet URLs and merchant-approved UPI.
- Implement mobile-first shared primitives and role-based layouts. Use real-time 3D only on the public landing page. Core navigation, copy, browsing and forms must work independently of the scene. Use lightweight CSS or Motion transitions elsewhere. Build against the [device and accessibility contract](platform-contracts.md#responsive-and-accessible-interface).
- Use protected server authorization and RLS as complementary controls. Customer roles come from live membership, admin authorization has its own source, and product access comes from a buyer entitlement. Avoid caching private responses or exposing privileged secrets in generated code or preview projects.
- Display proposals and examples honestly. In development, use names, media, QR stand-ins, UTRs and data explicitly marked as synthetic. Production content is owned and approved by the founder.

## Build loop

1. Read this file, shared contracts, the current module and the named prerequisite modules. Inspect existing dependencies and schema. Establish which earlier work is already verified.
2. Implement schema, permission checks and needed state transitions alongside the UI. Each feature must work through its normal route. Include loading, empty, validation, retry and success states. Retain safe user input on recoverable failures.
3. Update the local setup, environment variable reference and migration or seed commands when the module changes them. Feature flags may hide unfinished commerce or billing routes until the supporting data and policies exist. Keep public navigation and integrated modules free of dead actions.
4. Run lint, type checks, build and module acceptance checks. Capture the relevant viewport and role, exact command and result. Use local/fake services when live configuration is unavailable and list the separate live verification.
5. At handoff, give the changed files and routes, tests run, setup needed, decisions made, and unresolved release gates. Identify simulated flows and summarize failures with reproducible steps.

## Release acceptance

- A visitor on a normal mobile connection can navigate, inspect work and submit an inquiry without waiting on the 3D scene. Layout and interactions work on phones, tablets and laptops with touch, keyboard and reduced motion.
- The founder can qualify a lead, create a workspace and invite the business owner. The owner can find milestones, approved notes, files, payment status and support. Tenant and buyer isolation hold through UI, API and storage.
- A reconciled UPI payment fulfills the intended invoice exactly once. Retries and rejected evidence preserve correct billing and access. A Market buyer receives access only on fulfillment and can return to the authenticated library.
- A design request can reach delivery through scope agreement, drafts, feedback, revisions and recorded client approval. The founder can operate the end-to-end queues from Console.
- Route states, staff permissions, recovery, production config, backups and rollback are verified. Use the [launch checklist](modules/10-launch-and-qa.md) for release sign-off.
