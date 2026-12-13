# Lovable frontend prompt

Paste the brief below into a new Lovable project as the starting prompt. It is self-contained. Use synthetic data and original or rights-cleared placeholders. Keep the generated UI as a frontend prototype to port into the platform repository when approved. The production visual implementation is described in [Module 01](modules/01-cinematic-frontend.md). [Lovable ChatGPT app documentation](https://docs.lovable.dev/tips-tricks/chatgpt-app)

## Paste into Lovable

Build the responsive frontend for **Northfield Studio**, an independent creative technology studio for cafés, restaurants, local shops, salons, gyms and student organizations. Northfield sells websites and digital experiences, custom graphics and editable Canva products. The creative site is cinematic and editorial. The client and founder interfaces are fast, quiet and functional. Use your React/TypeScript frontend environment. Generate portable components, design tokens, route screens and a typed mock-data adapter so the design can move into Next.js App Router and connect to Supabase later.

### Visual direction

- Use the lowercase **northfield.** wordmark with an original four-point star and orbital line mark. The visual centerpiece is the Northfield Core, an original 3D four-point star nested in precision-machined orbital rings.
- Use Obsidian `#080808`, Carbon `#161616`, Paper `#F5F5F5` and Acid Lime `#D1FE17`. Use Space Grotesk for display and Inter or Manrope for body. Pair a dark chrome sculpture with subtle grain, thin rules, angled depth and precise editorial spacing. Keep accent lime for actions, indicator and focused highlights. Avoid heavy blur, generic gradient backgrounds, template walls of identical cards and decorative labels. Use lime on dark or dark text on lime with verified contrast.
- Lead with “Your business. A new direction.” Add “Design. Technology. Digital experiences.” if it clarifies the offer. Hero primary action is “Book a discovery call” and secondary action is “Explore our work”. Use a calm, capable voice. Show believable visual concept work, clearly tagged, rather than invented clients, reviews or metrics.

### Build pass 1 · Home and design system

Make six chapters in normal document flow with ordinary links and a responsive nav that opens work, services, market, pricing and contact immediately.

1. **Arrival** — Show logo, heading and primary action on first paint. Place the Core to the right of the editorial headline on laptop and below or beside it as space permits on smaller devices. Begin with a high-quality reserved-aspect-ratio poster, then ease the star and dark metal rings into place after the scene loads.
2. **Manifesto** — A short explanation of the studio's purpose, with a restrained text reveal and slight camera dolly tied to scroll.
3. **Web experiences** — Showcase a concept café menu, retail catalogue and salon/gym inquiry site as asymmetric editorial feature rows. Let art move slightly through depth. Give every case study a permanent descriptive link.
4. **Design studio** — Float two or three layered festival/café poster compositions with modest parallax and a visible service link.
5. **Marketplace** — Land the art in a stable gallery of realistic product covers. Include visible names, count, category and illustrative prices. Link to the catalog.
6. **Contact** — Bring the orbit back to the four-point star and show booking and project brief CTAs.

Use an original procedural React Three Fiber/Three.js scene or an optimized original GLB if available. Use GSAP/ScrollTrigger only for a scoped enhanced timeline with native scroll and refs. Keep 3D out of the interaction/accessibility path and dynamically separate from the primary bundle. Cap resolution on slower hardware, pause animation offscreen and when hidden, avoid post-processing on constrained devices and implement a concise static or 2D fallback. If WebGL or the dependency cannot run reliably in this environment, ship the high-quality poster and preserve a swap-in component boundary for the live scene. On reduced motion, default to a still and show all content immediately. No intro gate, scroll hijack or hover-only action. Reserve media space and provide a touch-safe layout. Keep the initial 3D model under 1 MB compressed if used.

### Build pass 2 · Public screens

Use a shared navigation/footer and real internal navigation for `/work`, `/work/:slug`, `/services/web`, `/services/design`, `/market`, `/market/:slug`, `/pricing`, `/book`, `/start`, `/about`, `/legal` and `/login`.

- Portfolio filters and detail screens need scope, images, project label and readable structure. Web and Design services include core deliverables and quote CTAs.
- Market gallery needs search, category filters, sorting, clear empty results and an accessible image preview. Product detail needs title, count, dimensions, Free/Pro note, license, illustrative price and purchase button. Fixture packs may include Café Collection 30/₹299, Festival Edition 50/₹499, Wedding Edit 20/₹399 and Campus Collection 40/₹349.
- Pricing shows separate setup and recurring costs and a monthly/yearly toggle. Fixtures are Starter setup ₹2,999 with ₹499/mo or ₹4,990/year, Growth setup ₹5,999 with ₹999/mo or ₹9,990/year, and Premium setup ₹11,999 with ₹1,999/mo or ₹19,990/year. Label prices as illustrative.
- Mock brief and booking forms with labels, useful inline validation, pending state and a demo confirmation. Don't send live email or store real form data. Include a responsive login preview. All demo forms and checkout states must visibly indicate they are demonstrations.

### Build pass 3 · Space and Console previews

Build lightweight shells with a laptop side navigation and tablet drawer, and compact phone navigation with project and billing shortcuts. Use synthetic record fixtures. Include coherent list/detail, loading, blank, blocked and error states. Keep motion to small state changes.

- **Space** shows an overview and next action, websites, project timeline and milestones, design brief and draft review, meetings and approved notes, shared files and communications, billing and subscription history, support and basic analytics where configured. Add personal My Library and Orders previews for buyers.
- **Console** shows overview, lead follow-ups, organizations/clients, projects, design queue, Market catalog/orders, billing and payment review, meetings/messages, portfolio, settings and audit list. Use a realistic but clearly synthetic invoice detail with pending → submitted → verified/rejected examples. No real credentials, admin setup, bank QR, external send or payment claim. Use a placeholder QR visual that cannot initiate a transfer.

### Responsive acceptance and handoff

- Test at 320, 390, 768, 1024 and 1440 CSS pixels and include tablet landscape. Scale type fluidly and avoid overflow. Keep navigation, copy, pricing, forms, links and hero CTAs usable without the 3D component or hover. Provide keyboard access, visible focus, semantic form labels, enough contrast and accessible dialogs and filters. Aim for 44 px touch targets and support reduced motion and 200% zoom.
- Work through pass 1 first and review the real preview at phone, tablet and laptop sizes before styling passes 2–3. Keep the first render of the home page independent of heavy graphics. Measure the model size and record throttled rendering issues and device fallbacks. Avoid calling preview measurements production field metrics.
- Deliver reusable tokens and components, route inventory, 3D source plus poster, asset attribution/license list, fake data adapter, clear instructions for removing prototype data, and a screenshot or preview of each device size. Port visual components and safe assets into the main repo, map links to production routes and wire real state from the production handlers and permission checks. Keep the preview private during development.

## Resume the existing Lovable prototype

Open the [unpublished Northfield Studio project](https://lovable.dev/projects/5048f3ea-9cf7-4d2d-b35d-f88287fad54f). The first build saved the opening hero, 3D Core/poster, responsive site navigation, sample data and route shells before the workspace ran out of credits. Continue in this project when build credits are available.

Verification of saved revision `0f9c173` passed the local build, TypeScript check and eight included tests. The local development browser rendered the live Core and kept the primary CTA visible at 390, 768 and 1440 CSS px without horizontal overflow. The 3D pause and phone menu worked. The other routes are placeholders. The hosted preview requires sign-in, the local production preview command could not resolve its server entry, and real-device and reduced-motion checks remain pending.

> Continue this project and preserve the existing hero, procedural Core, static poster, palette and navigation. Complete the remaining five homepage sections from the brief above in normal document flow. Use the existing mock case-study and product records to populate the editorial work, design and market sections. Verify that 3D movement pauses offscreen and that the poster remains usable with reduced motion or unavailable WebGL. Run the build and test the homepage and menu at 390, 768 and 1440 CSS px before moving on. After the homepage is checked, use build passes 2 and 3 above to replace the public, Space and Console placeholders in order. Keep the project unpublished and use local demo data for all interactions.
