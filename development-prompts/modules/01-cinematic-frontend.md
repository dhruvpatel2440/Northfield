# Module 01 · Brand, responsive UI and cinematic homepage

> Build the production visual system and homepage in the existing Next.js app. Read the [master prompt](../00-master-build-prompt.md), [shared contracts](../platform-contracts.md) and Module 00. Blueprint pp. 1, 4–7, 18. The [Lovable brief](../lovable-frontend-prompt.md) is a prototype and handoff spec.

## Art direction

Create an original lowercase **northfield.** wordmark and a four-point North Star with an orbital mark. Use Obsidian `#080808`, Acid Lime `#D1FE17`, Carbon `#161616` and Paper `#F5F5F5`. Define color, typography, spacing, radii, focus, elevation and motion tokens. Use Space Grotesk display type with Inter or Manrope for body and UI. Compose with asymmetrical editorial grids, dark chrome, precise rules, subtle grain and restrained lime light. The blueprint's phrases “Your business. A new direction.” and “Design. Technology. Digital experiences.” can anchor concise copy. Create original orbit artwork with precision-machined rings and a star silhouette. Use original or permission-cleared imagery and keep project labels accurate.

## Homepage and motion

| Chapter | HTML and action | Enhanced motion |
| --- | --- | --- |
| Arrival | Immediate statement, primary `/book` CTA and secondary `/work` link | Star and rings ease into the Northfield Core after meaningful content loads |
| Manifesto | Brief studio positioning and the kinds of clients served | Type reveal and shallow camera dolly tied to native scroll |
| Web experiences | Selected work with descriptive links to case studies | Depth on card entry with hover/focus and tap-safe content |
| Design studio | Real or concept-labeled poster work and services link | A few poster layers move gently in depth |
| Marketplace | Editorial, browsable pack previews and link to the catalog | Gallery settles into a stable readable grid |
| Contact | Discovery call and project brief actions | Rings resolve into the stationary star |

- Build an original procedural scene with Three.js, React Three Fiber and Drei, or use a compressed authored GLB with permitted textures. Mount one isolated client-side scene asynchronously after the content. Use native scroll and a scoped GSAP ScrollTrigger timeline for enhanced chapters. Drive progress through refs and clamp values so direct entry, resizing and history navigation settle predictably. Clean up timeline, listeners and GPU resources when unmounted.
- Use one stable poster before lazy import and as fallback for reduced motion, WebGL failure or context loss, low-power/data-saving mode and weak devices. Keep decorative canvas out of the tab order and assistive tree. Caption meaningful work in HTML. Favor normal document flow. Limit any pin to appropriate wide screens and preserve anchors, sticky nav and page scrolling. UI microinteractions use CSS or lightweight Motion.
- For laptops, use a split text/sculpture hero and asymmetric editorial bands. For tablets, keep a smaller sculpture beside or below the headline according to the available height and width. For phones, keep headline and CTA reachable with a restrained poster or opt-in/light 3D tier. Cap DPR, disable costly effects on low tiers, pause offscreen or hidden scenes and stop continuous frames when static. Ensure the menu, footer and project links are correct through touch and keyboard.

## Acceptance

- All six chapters remain readable and navigable with JS enhancement off, WebGL blocked, reduced motion on or a canvas context lost. No forced intro, scroll trap, pointer interception, hover dependency or inaccessible carousel. Skip links and nav bypass the experience.
- Verify 320/390/768/1024/1440 px plus tablet orientation, a real Android phone and iOS Safari. Check text contrast, focus, zoom, touch, and that no 3D script/network request blocks the headline, navigation or inquiry path.
- Target an initial compressed model under 1 MB if a model is shipped. Aim for 60 FPS on capable desktops and adaptive 30–60 FPS on mobile, downgrading to the poster when needed. Record initial bundle/model size and a throttled Lighthouse run. Track LCP ≤ 2.5 s, INP ≤ 200 ms and CLS ≤ 0.1 at the 75th percentile when field data is sufficient.
