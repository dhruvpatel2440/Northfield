# Module 07 — Client Template Orders, cart, checkout and My Library

**Dependencies:** 03, 04, 05. Implement with master and shared contracts.

## Existing implementation
`routes/space.tsx` orders/library tabs, `LiveClientSpace.tsx`, `components/app/Billing.tsx` (`ClientBilling`, `useBilling`), `components/site/LiveCheckout.tsx`, `routes/market*.tsx`, `lib/demo-session.ts`, `use-catalog.ts`, `billing.server.ts`, `billing-contract.ts`, billing SQL. Orders currently focus on historical invoices; marketplace/cart is public-facing. `billing_asset` gates Canva delivery by verified buyer entitlement. Keep it.

## Required behavior
- Extend Template Orders to include Browse Templates, Cart and Order History within existing Client Space. Reuse current public product cards/detail/preview and dynamic catalog from Module 04; show published products, price, category, search and license. Keep public marketplace independently browseable. Do not duplicate product source or use static fallback that resurrects hidden products.
- From public market, a guest may select templates; checkout requires verified account and then resumes in client dashboard. Preserve selected slugs across login/OTP. Revalidate published/sale flags, price and license, already-owned items, availability and cart size on server. Explain updated prices or unavailable items, require confirmation before creating invoice. Use buyer scope; no organization selector or forcing an unrelated org for personal purchases.
- Cart supports quantity rules consistent with digital products (one per unique slug unless owner authorizes another license model), removal, totals and empty states. Preserve order retry key and prevent duplicate invoices. Use common checkout and UPI proof/status from Module 05. Existing old `/cart` and `/checkout*` links should route safely to authorized order context; do not break bookmarked order/status links.
- History includes all own orders, line snapshots, statuses, invoice number, amount, proof status, date, retry/continue where allowed and PDF receipt link after Module 12. Paginate before presenting large lists. Pending/rejected/expired order never unlocks delivery; manual verification must grant entitlement exactly once.
- My Library shows verified owned packs, title, preview, purchase date/license and Open in Canva action. Keep `billing_asset` authorization and safe delivery-link validation; don't return raw delivery link through public catalog or other account. Archived products and ended subscriptions do not erase legitimate historical purchase access; existing refund/revocation policy remains authoritative. Handle unavailable asset with helpful support action, not exposing private data.

## UI mandate
Preserve existing Client Space sidebar and tabs, `WorkspaceBoard`, `Panel`, `RecordPages`, `ArtCover`, existing market and checkout composition, typography, animations, buttons and breakpoints. Add only contextual tabs/cart actions and necessary panels. No new UI theme or duplicate dashboard. Preserve cart across normal refresh; separate user-specific state at account change.

## Database/API
Reuse `billing_catalog`, `billing_read`, `billing_action`, `billing_asset`, billing orders, lines and entitlement sources. Extend only required read fields/pagination and dynamic catalog compatibility. If schema change is required provide canonical migration and owner SQL. No changes to refund or license terms without approval.

## Acceptance
- New founder-published product appears on both marketplaces; correct price and rights; hidden product direct route denied.
- Guest handoff restores cart; changed product requires review; buyer A cannot access B's order, proof or delivery even within same org.
- Cart -> invoice -> payment proof -> verified purchase -> library; local synthetic verification only. Duplicate checkout/verification, rejected evidence and refund regression tests.
- Old order status links and previously purchased archived packs work correctly. Keyboard/mobile checkout and record layouts tested.

**Deliver:** end-to-end local flow evidence, focused tests, any SQL/validation and before/after theme comparison.
