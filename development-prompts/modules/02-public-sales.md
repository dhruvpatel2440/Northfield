# Module 02 · Portfolio, web services, pricing and sales

> Implement public discovery and lead capture. Use the [shared contracts](../platform-contracts.md) and Modules 00–01. Blueprint pp. 3, 7, 10, 18–19. Integrate lead and booking management into Modules 05 and 09.

## Implement

- `/work` and `/work/[slug]` use a published portfolio with category filters, previews, context, scope, technologies, live links and actual outcomes where documented. Classify each as client work, personal work or concept. Assess Patel Farshan, SentinelCore, SkillForge AI and POS Billing System as candidate entries. Publish substantiated project details and permission-cleared assets. Seed labeled concepts for a café digital menu, retail catalogue and salon/gym enquiry site. Optional likes use a guard against repeat likes and anonymous abuse with an aggregate public count.
- `/services/web` explains websites, landing pages, menus, catalogues, maintenance and outcomes. Provide `/services/design` framing and navigation for Module 08; stage the Market entry until Module 07. Provide `/about` and the `/legal` information architecture for approved policies. Provide `/login` navigation and integrate real auth in Module 03. Render pages server-side or pre-render, with descriptive titles, stable canonical URLs, social previews, sitemap/robots and descriptive media alt text. Exclude previews, private routes and unpublished content from indexes.
- `/pricing` reads published price tiers. Show setup and recurring prices separately, a monthly/annual toggle with explicit cadence, deliverables, exclusions and approved renewal and cancellation language. Website yearly prices below equal ten monthly payments. Custom domains, e-commerce, major redesigns and paid third-party tools are individually quoted. Use the approved policy source for final commercial terms.

| Proposed plan | Setup | Monthly | Annual | Scope |
| --- | ---: | ---: | ---: | --- |
| Starter | ₹2,999 | ₹499 | ₹4,990 | One page, contact/WhatsApp, basic maintenance, 1 minor update/mo |
| Growth | ₹5,999 | ₹999 | ₹9,990 | Up to five pages, catalogue, basic SEO and analytics, 3 minor updates/mo |
| Premium | ₹11,999 | ₹1,999 | ₹19,990 | Custom scope, enquiry or booking, CMS, priority support, 5 minor updates/mo |

Include proposed add-ons where approved. Custom graphics ₹999–₹3,999/mo with scoped creative and revision counts. Packs typically ₹99–₹999. Café Growth proposal ₹2,999 setup plus ₹1,499/mo with maintenance and up to eight simple graphics subject to agreed scope. Keep indicative offers out of live invoice logic until approved.

## Lead and booking flow

Implement `/start` for project briefs and `/book` for meeting requests. Gather contact, business, service interest, project objective, budget band, preferred timing and consent as appropriate. A booking request stores preferred availability and time zone and clearly indicates founder confirmation is pending. Provide immediate confirmation with next steps after the server persists it. Preserve typed values on recoverable failures. Rate limit and validate writes, use spam controls, keep contact info private, and use a request key to prevent duplicate leads from double submits. Save source/context without sensitive identifiers in URLs.

Use `leads` with a small tracked pipeline such as new → contacted → qualified → proposal sent → accepted or lost. Store notes, consent and status timestamps. Record contact → demo → brief or call → scope/proposal → workspace as a trackable path. Enqueue receipt and founder notification in a durable transaction with lead capture. The local environment can use a mail sink, with live sends and meeting confirmation verified in Module 09.

## Acceptance

- Visitor opens a case study on 390 px, changes a filter, opens pricing and submits a brief on a throttled connection. The lead and notification intent each exist once through retries. A booking is visibly pending until confirmed.
- Published prices and annual cadence match the selected tier on every viewport. Unpublished entries are unavailable by slug and unindexed. Concept demos are labeled, empty filter results are actionable, and all active CTAs work with touch and keyboard.
