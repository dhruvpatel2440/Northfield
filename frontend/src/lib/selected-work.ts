import type { PublicCaseStudy } from "./studio-contract";

const sites = [
  ["sentinelcore-dhruv", "SentinelCore", "Cybersecurity", "A simulated network shows how an analyst can follow an alert from detection to response.",
    ["Network visualisation", "Product walkthrough", "Landing page"],
    "How can someone understand a network alert without reading a dashboard full of logs?",
    "Pair a globe with a short sequence that follows the alert. Use lime highlights against charcoal to draw attention to the active signal.",
    "The walkthrough connects the network overview to the steps an analyst takes next."],
  ["patel-farshan", "Patel Farsan", "Retail", "A Gujarati and English storefront for a farsan shop established in 1985.",
    ["Bilingual storefront", "Food menu", "Ordering flow"],
    "Give returning customers a quick route to the menu while introducing the shop to first-time visitors.",
    "Lead with the Gujarati wordmark and a warm cream background. Place ordering and menu browsing beside the introduction.",
    "Visitors can choose between browsing the menu and starting an order from the first screen."],
  ["dhruv-times", "The Dhruv Times", "Personal portfolio", "Dhruv Khirsariya’s portfolio takes the form of a newspaper, with a masthead, a ticker and a night edition.",
    ["Editorial layout", "Personal branding", "Day and night themes"],
    "Bring projects, education and credentials together without turning the homepage into a long résumé.",
    "Organise the site into newspaper sections. Use a dated masthead, serif headlines and a moving strip of news.",
    "Readers can jump from the front page to stories, credentials and contact details."],
  ["sfic-beta", "Surakshit Gujarat", "Digital safety", "A Gujarati-first website that helps people pause and check unfamiliar messages, links and offers.",
    ["Gujarati", "Hindi", "English"],
    "Make the first step of checking a suspicious message clear across three languages.",
    "Give the language choices a permanent place in the header and lead with a single action in Gujarati.",
    "Visitors can switch languages, read the guide or start checking a message."],
  ["skill-forge-ai-kappa", "SkillForge AI", "Education", "A learning platform for full-stack development, with quizzes, AI mentorship and mock interviews.",
    ["Learning platform", "Sign-in page", "GitHub and Google access"],
    "Explain what the learning platform offers before asking a student to sign in.",
    "Keep the introduction and both sign-in options together in a compact panel on a dark background.",
    "The public preview shows the sign-in screen. Access to the learning tools requires an account."],
] as const;

export const webWork: PublicCaseStudy[] = sites.map(([slug, title, sector, summary, scope, challenge, approach, outcome]) => ({
  slug, title, sector, summary, scope: [...scope], challenge, approach: [approach], outcome,
  discipline: "Web", label: "Personal work", motif: "type",
  palette: { bg: "#faf8ef", ink: "#191919", accent: "#435425", soft: "#d8dfbc" },
  cover_url: "/media/web-work/" + slug + ".jpg",
  liveUrl: "https://" + slug + ".vercel.app/",
}));

const stories: Record<string, [string, string, string]> = {
  "canva-college-events": ["Give each CyberKavach announcement a clear purpose, from speaker introductions to sponsor thanks.",
    "Use bold red headings for announcements and photo grids for event recaps. Leave room for partner logos on sponsor posts.",
    "The collection follows the event from its first announcements through the closing thank-you posts."],
  "canva-shop-festival": ["Keep Patel Farsan recognisable across a year of seasonal greetings.",
    "Frame each festival illustration with the shop mark and Gujarati lettering. Change the colours and imagery for each occasion.",
    "The shop identity carries across Diwali greetings, Independence Day posts and promotional stories."],
  "canva-customer-creatives": ["Give each Instagram post its own character while keeping the customer’s photographs in focus.",
    "Combine narrow photo strips, layered portraits and type placed around the subject.",
    "Four posts show how the same portrait format can hold travel photographs, celebrations and individual portraits."],
  "canva-special-projects": ["Create identifiable marks for a college department and a food shop, alongside an annual club recap.",
    "Pair a circular academic seal with a Gujarati shop wordmark. Let the year dominate the CyberKavach recap.",
    "The gallery includes the CSE department emblem, Patel Farsan logo and CyberKavach 2026 Wrapped graphic."],
};

export function selectedWork(published: PublicCaseStudy[]) {
  const projects = published.map(project => {
    const story = stories[project.slug];
    if (!story || project.challenge !== "Create distinct layouts for the subjects shown in this selected portfolio collection.") return project;
    return { ...project, challenge: story[0], approach: [story[1]], outcome: story[2] };
  });
  const websites = webWork.filter(site => !projects.some(project => project.slug === site.slug));
  return websites.flatMap((site, index) => [site, ...projects.slice(index, index + 1)]).concat(projects.slice(websites.length));
}
