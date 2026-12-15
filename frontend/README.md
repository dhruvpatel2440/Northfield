> Current backend and release status: see [development progress](../DEVELOPMENT-PROGRESS.md), [design workflow](DESIGN-WORKFLOW.md), [studio operations](STUDIO-OPERATIONS.md) and [launch runbook](LAUNCH-RUNBOOK.md). Older prototype instructions below are historical; live workspaces and checkout do not use browser-only demo verification.

# Northfield Studio frontend

This local frontend starts from the saved Lovable hero in revision `0f9c173`. It includes the six homepage sections, portfolio and product details, services, pricing, booking, briefs, demo checkout, Client Space and Founder Console.

The Northfield Design Kit sets the palette, typography and page composition. Space Grotesk and Inter are served locally. The homepage uses the saved orbital geometry with lime and chrome materials, pointer and scroll responses, a pause control and a static kit poster for reduced motion or unavailable WebGL. The public pages use larger motion accents, while forms and workspaces favor short feedback transitions.

## Run locally

From this directory, use Node.js 24 and Bun to install the locked dependencies.

```sh
bun install --frozen-lockfile
npm run dev
```

For a local production build, run the following commands. The preview defaults to [127.0.0.1:4173](http://127.0.0.1:4173/). Set `PORT` to change the port.

```sh
npm run build
npm run preview
```

## Try the main journeys

- Open [Pricing](http://127.0.0.1:4173/pricing), switch to annual billing, and submit a project brief with fictional details. The [backend setup](supabase/README.md) explains how to inspect local submissions privately.
- Add packs from [Northfield Market](http://127.0.0.1:4173/market) to the [cart](http://127.0.0.1:4173/cart). Continue through checkout and submit a sample reference such as `DEMO-1234`. Verify it in [payment verification](http://127.0.0.1:4173/console/payments), then open [My Library](http://127.0.0.1:4173/space/library) in the same browser.
- Try [Client Space](http://127.0.0.1:4173/space) for projects, design approvals, messages, tickets, invoices and website activity. Use [Console settings](http://127.0.0.1:4173/console?tab=settings) to restore the original demo data.
- Request a plan change in [Client Space](http://127.0.0.1:4173/space/subscription) and review it in [Plans and renewals](http://127.0.0.1:4173/console/subscriptions). A plan change leaves already issued sample invoices at their original amounts.

Project briefs and booking requests now use the server and database. Order status, dashboard changes and other demo actions still use browser storage. Use fictional data when developing locally. The [backend setup](supabase/README.md) explains local Postgres, Supabase staging, and the remaining [platform modules](../development-prompts/README.md).

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

Use viewport widths 320, 390, 768, 1024 and 1440 CSS pixels to check the layout. To open a development preview on a phone or tablet on the same local network, run `npm run dev -- --host 0.0.0.0` and use the network address printed by Vite.

## Artwork

The orbital star and poster use the saved original Lovable geometry and procedural artwork. The lead [Ember & Oat concept image](public/media/ember-and-oat.webp) was generated with the built-in image tool and encoded as WebP.

The [Rowan Supply concept image](public/media/rowan-supply.webp) was also generated with the built-in image tool. Its prompt called for an editorial photograph of a tablet displaying the fictional Rowan Supply shop on a limestone plinth, with daylight, olive textiles, and ivory stoneware.

### Cinematic artwork prompts

- [Northfield Orbit](public/media/northfield-orbit.webp) · Wide 3:2 cinematic image for website hero, original premium futuristic design studio called Northfield, NO text. A monumental brushed-titanium four-point navigation star floating above a dark glass test chamber, framed by two enormous tilted orbital rings and a subtle reflection. Main sculpture entirely on the RIGHT half around x=73%, left 45 percent very dark near-black clean negative space for overlaid text. Low camera, violet blue rim lighting and tiny amber flare on the right, neutral black shadows, controlled volumetric haze, believable high-end physical materials, still from an auteur science-fiction title sequence, striking readable silhouette, no people, no words, no logos, no borders.
- [Monsoon Sound campaign](public/media/monsoon-campaign.webp) · Wide 3:2 cinematic studio photograph for Northfield's graphic design services. A stack of original printed futuristic music festival poster designs on a black optical table; graphic ultraviolet, vermilion and pale ivory abstract concentric wave and split typography motifs with bold abstract letterforms only, minimal text, one metallic chrome paperweight, strong angular cyan sidelight, real paper grain and tactile metallic ink, long lens, no human models, no brand logos, no watermarks. Rich dark backdrop, framed to work as a full bleed media tile.
- [Form Studio](public/media/form-studio.webp) · Wide 3:2 cinema still for Northfield's original Form Studio booking website concept. One near-black premium smartphone in a raw concrete fitness and wellness studio, angular mirrored metal, smoked glass, subtle ultraviolet light strip and realistic dim white sunlight, screen shows a crisp dark booking interface with heading FORM STUDIO and quiet date controls. Product clearly visible. Bold shadows and coherent architectural materials, no unrelated branding or watermarks.

<details>
<summary>Image generation prompt</summary>

Use case: product-mockup. Create a premium wide editorial case-study photograph for the fictional Ember & Oat independent café website designed by Northfield Studio. 3:2 landscape. Close still life with a graphite smartphone tilted gently on a walnut café table, screen showing a clean cream editorial café menu headed exactly “EMBER & OAT”, a small ceramic flat white at the edge, folded cream paper, natural afternoon side light and soft shadows, warm walnut / espresso / cream palette, cinematic product photography, tactile grain, centered and crop-safe, designed for a polished design studio portfolio. Make the phone clearly recognizable but use minimal screen copy. No watermarks, third-party logos, background text, borders, or collage.

</details>

