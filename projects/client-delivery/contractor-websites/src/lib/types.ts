// Data shapes from docs/SPEC.md section 7.1. Seed data in src/data/<site>/*.json must match these.
// All content is fictional; coordinates are neighborhood-level only.

export type SiteId =
  "vance" | "halvorsen" | "marrow" | "brightframe" | "cinderwell";

export interface ImageRef {
  src: string;
  alt: string;
  /** Key into public/images/CREDITS.md */
  credit: string;
  /** Description of the intended photo; becomes the alt once a real photo replaces a placeholder. */
  photoBrief?: string;
}

export interface Project {
  id: string;
  site: SiteId;
  title: string;
  slug: string;
  category: string;
  sector?: string;
  borough?: string;
  year: number;
  valueBand?: string;
  sqft?: number;
  lat?: number;
  lng?: number;
  images: ImageRef[];
  summary: string;
}

export interface Testimonial {
  id: string;
  author: string;
  role: string;
  company?: string;
  quote: string;
  rating?: number;
}

export interface Availability {
  timezone: string;
  weekly: { day: number; start: string; end: string }[];
  slotMinutes: number;
  blackoutDates: string[];
}

export interface EstimateRates {
  roomTypes: { id: string; basePerSqft: number }[];
  tiers: { id: string; multiplier: number }[];
  options: { id: string; flat: number }[];
}

export interface LeadInput {
  budgetBand: string;
  timeline: string;
  projectType: string;
  zip: string;
  isDecisionMaker: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  due: string;
  done: boolean;
}

export interface CalEvent {
  id: string;
  title: string;
  date: string;
}

export interface PortalProject {
  id: string;
  name: string;
  progressPct: number;
  budget: number;
  spent: number;
  startDate: string;
  endDate: string;
  milestones: Milestone[];
  events: CalEvent[];
}

export interface ChangeOrder {
  id: string;
  title: string;
  amount: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  comment?: string;
}

export interface Invoice {
  id: string;
  number: string;
  amount: number;
  issued: string;
  due: string;
  status: "paid" | "due" | "overdue";
}

export interface Notification {
  id: string;
  ts: string;
  kind: string;
  text: string;
  read: boolean;
}

export interface OutboxMsg {
  id: string;
  channel: "email" | "sms";
  to: string;
  subject?: string;
  body: string;
  scheduledFor: string;
  trigger: string;
}

export type SiteTypeTag = "Personal portfolio" | "Company website";

export interface ShowcaseCard {
  site: SiteId;
  brand: string;
  typeTag: SiteTypeTag;
  styleName: string;
  /** Exactly three feature highlights. */
  features: string[];
  hero?: ImageRef;
}

export interface TimelineEntry {
  year: number;
  title: string;
  detail: string;
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  year: number;
}

export interface Reference {
  id: string;
  name: string;
  role: string;
  relation: string;
}

export interface PhotoCredit {
  /** Matches ImageRef.credit. */
  id: string;
  title: string;
  author: string;
  licence: string;
  licenceUrl: string;
  sourceUrl: string;
}

export interface VanceStat {
  value: string;
  label: string;
}

export interface VanceHero {
  eyebrow: string;
  headline: string[];
  stats: VanceStat[];
}

export interface VanceProfile {
  positioning: string;
  hero: VanceHero;
  portrait?: ImageRef;
  bio: string[];
  timeline: TimelineEntry[];
  certifications: Certification[];
}

export interface Slot {
  id: string;
  date: string;
  start: string;
  end: string;
}

export interface AvailabilityResponse {
  simulated: true;
  site: SiteId;
  timezone: string;
  slotMinutes: number;
  from: string;
  days: number;
  slots: Slot[];
}

export interface Option {
  value: string;
  label: string;
}

export interface HalvorsenTaxonomy {
  sectors: string[];
  boroughs: string[];
  valueBands: string[];
}

export interface Stat {
  value: string;
  label: string;
}

export interface Service {
  id: string;
  title: string;
  summary: string;
}

export interface HalvorsenHome {
  hero: {
    eyebrow: string;
    headline: string[];
    subhead: string;
    image: ImageRef;
  };
  stats: Stat[];
  services: Service[];
  featuredProjectIds: string[];
}

export interface CaseStudyMetric {
  value: string;
  label: string;
  detail?: string;
}

export interface CaseStudy {
  slug: string;
  projectId: string;
  title: string;
  client: string;
  deck: string;
  challenge: string[];
  approach: string[];
  metrics: CaseStudyMetric[];
  gallery: ImageRef[];
}

export interface HalvorsenFormOptions {
  deliveryMethods: Option[];
  trades: Option[];
  glLimits: Option[];
  unionStatuses: Option[];
}

export interface AttachmentMeta {
  name: string;
  size: number;
}
