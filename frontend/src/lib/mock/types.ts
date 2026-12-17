// Domain types shared by the mock adapter and, later, the Supabase adapter.
export type Palette = { bg: string; ink: string; accent: string; soft: string };
export type ArtMotif = "menu" | "catalogue" | "inquiry" | "festival" | "cafe" | "wedding" | "campus" | "type";

export type CaseStudy = {
  slug: string;
  title: string;
  sector: "Café" | "Retail" | "Salon" | "Gym" | "Restaurant" | "Student org";
  discipline: "Web" | "Design";
  label: string; // always "Concept work" for prototype fixtures
  summary: string;
  scope: string[];
  challenge: string;
  approach: string[];
  outcome: string;
  motif: ArtMotif;
  palette: Palette;
};

export type ProductCategory = string;
export type Product = {
  slug: string;
  name: string;
  category: ProductCategory;
  count: number;
  priceInr: number;
  dimensions: string;
  canva: "Free" | "Pro elements";
  license: string;
  description: string;
  motif: ArtMotif;
  palette: Palette;
  addedOrder: number;
  thumbnail?: string;
  previews?: string[];
  collection?: string;
};

export type Plan = {
  id: "starter" | "growth" | "premium";
  name: string;
  setupInr: number;
  monthlyInr: number;
  yearlyInr: number;
  blurb: string;
  features: string[];
};

export type InvoiceStatus = "pending" | "submitted" | "verified" | "rejected";
export type Invoice = {
  id: string;
  org: string;
  item: string;
  amountInr: number;
  issued: string;
  due: string;
  status: InvoiceStatus;
  reference?: string;
  note?: string;
};

export type Milestone = { title: string; date: string; done: boolean };
export type SpaceProject = {
  id: string;
  name: string;
  kind: "Website" | "Design";
  stage: string;
  progress: number;
  milestones: Milestone[];
};

export type Lead = {
  id: string;
  name: string;
  business: string;
  interest: string;
  stage: "New" | "Contacted" | "Call booked" | "Proposal";
  nextStep: string;
  age: string;
  brief?: { details: string; budget: string; targetDate: string };
};
export type Org = { id: string; name: string; sector: string; plan: string; projects: number; status: "Active" | "Onboarding" | "Paused" };
export type Meeting = { id: string; title: string; when: string; with: string; notes?: string };
export type FileItem = { id: string; name: string; size: string; updated: string };
export type Message = { id: string; from: string; body: string; when: string };
export type Order = { id: string; product: string; amountInr: number; date: string; status: "Delivered" | "Demo" };
export type AuditEntry = { id: string; actor: string; action: string; when: string };
