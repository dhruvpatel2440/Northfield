// SYNTHETIC PROTOTYPE DATA. Every record here is invented for the prototype.
// Remove this file and switch src/lib/mock/adapter.ts to a real data source before launch.
import type { AuditEntry, CaseStudy, FileItem, Invoice, Lead, Meeting, Message, Order, Org, Plan, Product, SpaceProject } from "./types";

const P = {
  espresso: { bg: "#3a3027", ink: "#f4e9d6", accent: "#dab17d", soft: "#795b43" },
  linen: { bg: "#ece6dc", ink: "#1b1b1b", accent: "#c2492b", soft: "#b9ad9b" },
  steel: { bg: "#263c3b", ink: "#edf1e7", accent: "#b8ccaa", soft: "#536c68" },
  rose: { bg: "#e9d3cf", ink: "#2b1a1a", accent: "#8a2f3b", soft: "#c79d97" },
  marigold: { bg: "#d59c62", ink: "#34251e", accent: "#873c32", soft: "#ebbf82" },
  ink: { bg: "#292839", ink: "#f4eee7", accent: "#daad94", soft: "#4b485b" },
  sage: { bg: "#c9d2bf", ink: "#1d2419", accent: "#3d5a2a", soft: "#9aa88b" },
  campus: { bg: "#304c43", ink: "#f8f4e7", accent: "#d6ba82", soft: "#5e7664" },
} as const;

export const caseStudies: CaseStudy[] = [
  {
    slug: "ember-and-oat-cafe-menu",
    title: "Ember & Oat — a café menu that updates itself",
    sector: "Café", discipline: "Web", label: "Concept work", motif: "menu", palette: P.espresso,
    summary: "A phone-first menu and ordering page for a neighbourhood café, with daily specials the owner edits in seconds.",
    scope: ["Mobile menu site", "Specials editor", "Table QR", "Google Maps listing"],
    challenge: "Printed menus go stale within a week and most guests scan from the table on a phone.",
    approach: ["One scrolling menu with sticky category tabs", "Specials pinned to the top each morning", "Large type and prices you can read in dim light"],
    outcome: "A concept showing how a small café could publish menu changes without a designer on call.",
  },
  {
    slug: "rowan-supply-retail-catalogue",
    title: "Rowan Supply — a shop catalogue with real stock",
    sector: "Retail", discipline: "Web", label: "Concept work", motif: "catalogue", palette: P.linen,
    summary: "An editorial catalogue for a homeware shop, with in-store availability and a WhatsApp enquiry on every item.",
    scope: ["Catalogue site", "Product photography direction", "Enquiry flow", "Stock badges"],
    challenge: "Customers called to ask if items were in stock before visiting.",
    approach: ["Collections laid out like a printed lookbook", "Stock status per item", "One-tap enquiry with the product prefilled"],
    outcome: "A concept for turning a walk-in shop into a browsable catalogue.",
  },
  {
    slug: "form-studio-inquiry-site",
    title: "Form Studio — salon & gym inquiry site",
    sector: "Salon", discipline: "Web", label: "Concept work", motif: "inquiry", palette: P.steel,
    summary: "A booking-intent site for a combined salon and training studio, routing each visitor to the right enquiry.",
    scope: ["Service pages", "Inquiry forms", "Class timetable", "Trainer profiles"],
    challenge: "Two businesses under one roof were sharing one confusing contact form.",
    approach: ["Split paths for hair, skin and training", "Short forms that ask only what the front desk needs", "Timetable that reads well on a phone"],
    outcome: "A concept for cleaner enquiries and fewer back-and-forth messages.",
  },
  {
    slug: "monsoon-sound-festival-posters",
    title: "Monsoon Sound — festival poster system",
    sector: "Student org", discipline: "Design", label: "Concept work", motif: "festival", palette: P.marigold,
    summary: "A modular poster and social system for a student music festival, built to be edited in Canva by the team.",
    scope: ["Poster series", "Social templates", "Line-up grid", "Canva handoff"],
    challenge: "A volunteer team needed to make dozens of assets in two weeks without breaking the look.",
    approach: ["One bold type lockup", "Grid that fits any number of acts", "Locked brand elements in Canva"],
    outcome: "A concept showing a festival identity a student team can run on its own.",
  },
  {
    slug: "kettle-house-cafe-identity",
    title: "Kettle House — café print and signage",
    sector: "Café", discipline: "Design", label: "Concept work", motif: "cafe", palette: P.sage,
    summary: "Window posters, table cards and loyalty cards for a tea house opening a second location.",
    scope: ["Window posters", "Table cards", "Loyalty card", "Menu board"],
    challenge: "The second location needed to feel related, not copied.",
    approach: ["Shared type, new colour", "Illustrated tea leaf motif", "Print-ready files with bleed"],
    outcome: "A concept for a small brand family across two shops.",
  },
];

export const products: Product[] = [
  { slug: "cafe-collection", name: "Café Collection", category: "Café", count: 30, priceInr: 299, dimensions: "1080×1350 px, 1080×1920 px, A4", canva: "Free", license: "Single business, unlimited posts", description: "Menu highlights, daily specials, opening hours and offer posts for cafés and bakeries.", motif: "cafe", palette: P.espresso, addedOrder: 3 },
  { slug: "festival-edition", name: "Festival Edition", category: "Festival", count: 50, priceInr: 499, dimensions: "1080×1350 px, 1080×1920 px, A3 poster", canva: "Pro elements", license: "Single organisation, one event season", description: "Posters, line-ups, countdowns and story frames for Diwali, Holi and campus fests.", motif: "festival", palette: P.marigold, addedOrder: 4 },
  { slug: "wedding-edit", name: "Wedding Edit", category: "Wedding", count: 20, priceInr: 399, dimensions: "5×7 in, 1080×1920 px", canva: "Free", license: "Personal use, one wedding", description: "Invitations, save-the-dates, schedules and welcome signs in a quiet editorial style.", motif: "wedding", palette: P.rose, addedOrder: 2 },
  { slug: "campus-collection", name: "Campus Collection", category: "Campus", count: 40, priceInr: 349, dimensions: "1080×1350 px, 1080×1920 px, A4", canva: "Free", license: "Single club or society", description: "Recruitment drives, event posters, results and story templates for student organisations.", motif: "campus", palette: P.campus, addedOrder: 1 },
  { slug: "bakery-specials", name: "Bakery Specials", category: "Café", count: 24, priceInr: 249, dimensions: "1080×1350 px, A5 card", canva: "Free", license: "Single business, unlimited posts", description: "Fresh-out-of-the-oven posts, price cards and pre-order notices.", motif: "menu", palette: P.linen, addedOrder: 5 },
  { slug: "night-market", name: "Night Market", category: "Festival", count: 36, priceInr: 449, dimensions: "1080×1350 px, A3 poster", canva: "Pro elements", license: "Single organisation, one event season", description: "Stall maps, vendor spotlights and night-market posters with high-contrast type.", motif: "type", palette: P.ink, addedOrder: 6 },
];

export const plans: Plan[] = [
  { id: "starter", name: "Starter", setupInr: 2999, monthlyInr: 499, yearlyInr: 4990, blurb: "A clear single page site for a single location.", features: ["One website page", "Contact or WhatsApp link", "Basic maintenance", "One minor update per month"] },
  { id: "growth", name: "Growth", setupInr: 5999, monthlyInr: 999, yearlyInr: 9990, blurb: "A site with room for a catalogue and more detail.", features: ["Up to five website pages", "Product or service catalogue", "Basic SEO and analytics", "Three minor updates per month"] },
  { id: "premium", name: "Premium", setupInr: 11999, monthlyInr: 1999, yearlyInr: 19990, blurb: "A custom project with more involved features and support.", features: ["Custom project scope", "Enquiry or booking flow", "Content management", "Priority support", "Five minor updates per month"] },
];

export const invoices: Invoice[] = [
  { id: "NF-DEMO-0141", org: "Ember & Oat (sample)", item: "Growth plan — December", amountInr: 999, issued: "01 Dec 2026", due: "08 Dec 2026", status: "pending" },
  { id: "NF-DEMO-0138", org: "Rowan Supply (sample)", item: "Starter setup", amountInr: 2999, issued: "24 Nov 2026", due: "01 Dec 2026", status: "submitted", reference: "DEMO-REF-7731", note: "Customer marked as paid. Awaiting review." },
  { id: "NF-DEMO-0132", org: "Form Studio (sample)", item: "Premium plan — November", amountInr: 1999, issued: "01 Nov 2026", due: "08 Nov 2026", status: "verified", reference: "DEMO-REF-6604", note: "Matched against sample statement." },
  { id: "NF-DEMO-0129", org: "Kettle House (sample)", item: "Poster series", amountInr: 3500, issued: "28 Oct 2026", due: "04 Nov 2026", status: "rejected", reference: "DEMO-REF-0000", note: "Reference did not match. Customer asked to resubmit." },
];

export const spaceProjects: SpaceProject[] = [
  { id: "p1", name: "Ember & Oat website", kind: "Website", stage: "Draft review", progress: 62, milestones: [
    { title: "Discovery call", date: "18 Nov", done: true }, { title: "Content collected", date: "25 Nov", done: true },
    { title: "First draft", date: "05 Dec", done: true }, { title: "Revisions", date: "14 Dec", done: false }, { title: "Launch", date: "20 Dec", done: false } ] },
  { id: "p2", name: "Winter specials posters", kind: "Design", stage: "Brief approved", progress: 30, milestones: [
    { title: "Brief", date: "02 Dec", done: true }, { title: "Concepts", date: "12 Dec", done: false }, { title: "Final files", date: "18 Dec", done: false } ] },
];

export const leads: Lead[] = [
  { id: "l1", name: "Asha M. (sample)", business: "Corner bakery", interest: "Starter site", stage: "New", nextStep: "Reply with discovery slots", age: "2h" },
  { id: "l2", name: "Dev P. (sample)", business: "Boxing gym", interest: "Growth site + posters", stage: "Contacted", nextStep: "Send pricing sheet", age: "1d" },
  { id: "l3", name: "Campus Film Club (sample)", business: "Student org", interest: "Campus Collection", stage: "Call booked", nextStep: "Call on Fri 4pm", age: "3d" },
  { id: "l4", name: "Neha R. (sample)", business: "Hair salon", interest: "Premium site", stage: "Proposal", nextStep: "Follow up on proposal", age: "6d" },
];

export const orgs: Org[] = [
  { id: "o1", name: "Ember & Oat (sample)", sector: "Café", plan: "Growth", projects: 2, status: "Active" },
  { id: "o2", name: "Rowan Supply (sample)", sector: "Retail", plan: "Starter", projects: 1, status: "Onboarding" },
  { id: "o3", name: "Form Studio (sample)", sector: "Salon & gym", plan: "Premium", projects: 3, status: "Active" },
  { id: "o4", name: "Kettle House (sample)", sector: "Café", plan: "—", projects: 1, status: "Paused" },
];

export const meetings: Meeting[] = [
  { id: "m1", title: "Draft walkthrough", when: "Mon 15 Dec, 11:00", with: "Northfield studio" },
  { id: "m2", title: "Discovery call", when: "18 Nov, 16:00", with: "Northfield studio", notes: "Approved: phone-first menu, daily specials, warm palette, launch before Christmas." },
];
export const files: FileItem[] = [
  { id: "f1", name: "menu-photos-sample.zip", size: "18.2 MB", updated: "25 Nov" },
  { id: "f2", name: "logo-sample.svg", size: "12 KB", updated: "19 Nov" },
  { id: "f3", name: "draft-1-review-notes.pdf", size: "240 KB", updated: "06 Dec" },
];
export const messages: Message[] = [
  { id: "c1", from: "Northfield", body: "Draft one is ready for review. Leave notes on each page.", when: "06 Dec" },
  { id: "c2", from: "You", body: "Looks great. Can the specials sit above the coffee list?", when: "07 Dec" },
];
export const orders: Order[] = [
  { id: "ORD-DEMO-21", product: "Café Collection", amountInr: 299, date: "02 Dec 2026", status: "Demo" },
  { id: "ORD-DEMO-17", product: "Campus Collection", amountInr: 349, date: "14 Nov 2026", status: "Demo" },
];
export const audit: AuditEntry[] = [
  { id: "a1", actor: "Founder (sample)", action: "Marked NF-DEMO-0132 verified", when: "09 Nov, 10:12" },
  { id: "a2", actor: "Founder (sample)", action: "Rejected NF-DEMO-0129 reference", when: "05 Nov, 18:40" },
  { id: "a3", actor: "System (sample)", action: "Created lead Asha M.", when: "Today, 08:02" },
];
