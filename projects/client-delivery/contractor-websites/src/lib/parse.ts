import type {
  Availability,
  Certification,
  ImageRef,
  Project,
  Reference,
  SiteId,
  Testimonial,
  TimelineEntry,
  PhotoCredit,
  VanceProfile,
  VanceStat,
} from "./types";
import { isISODate } from "./slots";

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function str(v: unknown, field: string): string {
  if (typeof v !== "string" || v.trim() === "") {
    throw new Error(`${field} must be a non-empty string`);
  }
  return v;
}

export function int(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new Error(`${field} must be an integer`);
  }
  return v;
}

export function arr(v: unknown, field: string): unknown[] {
  if (!Array.isArray(v)) throw new Error(`${field} must be an array`);
  return v;
}

export function rec(v: unknown, field: string): Record<string, unknown> {
  if (!isRecord(v)) throw new Error(`${field} must be an object`);
  return v;
}

export function parseImage(v: unknown, field: string): ImageRef {
  const o = rec(v, field);
  const image: ImageRef = {
    src: str(o.src, `${field}.src`),
    alt: str(o.alt, `${field}.alt`),
    credit: str(o.credit, `${field}.credit`),
  };
  if (o.photoBrief !== undefined) {
    image.photoBrief = str(o.photoBrief, `${field}.photoBrief`);
  }
  return image;
}

export function uniqueIds<T extends { id: string }>(
  items: T[],
  what: string,
): T[] {
  const seen = new Set<string>();
  for (const it of items) {
    if (seen.has(it.id)) throw new Error(`${what}: duplicate id "${it.id}"`);
    seen.add(it.id);
  }
  return items;
}

export function parseProjects(raw: unknown, site: SiteId): Project[] {
  const list = arr(raw, "Projects");
  const out = list.map((item, i): Project => {
    const at = `projects[${i}]`;
    const o = rec(item, at);
    if (o.site !== site) throw new Error(`${at}.site must be "${site}"`);
    const project: Project = {
      id: str(o.id, `${at}.id`),
      site,
      title: str(o.title, `${at}.title`),
      slug: str(o.slug, `${at}.slug`),
      category: str(o.category, `${at}.category`),
      year: int(o.year, `${at}.year`),
      images: arr(o.images, `${at}.images`).map((im, j) =>
        parseImage(im, `${at}.images[${j}]`),
      ),
      summary: str(o.summary, `${at}.summary`),
    };
    if (o.sqft !== undefined) {
      const sqft = int(o.sqft, `${at}.sqft`);
      if (sqft <= 0) throw new Error(`${at}.sqft must be positive`);
      project.sqft = sqft;
    }
    for (const k of ["lat", "lng"] as const) {
      if (o[k] !== undefined) {
        const n = o[k];
        if (typeof n !== "number" || !Number.isFinite(n)) {
          throw new Error(`${at}.${k} must be a finite number`);
        }
        project[k] = n;
      }
    }
    for (const k of ["sector", "borough", "valueBand"] as const) {
      if (o[k] !== undefined) project[k] = str(o[k], `${at}.${k}`);
    }
    return project;
  });
  return uniqueIds(out, "Projects");
}

export function parseTestimonials(raw: unknown): Testimonial[] {
  const out = arr(raw, "Testimonials").map((item, i): Testimonial => {
    const at = `testimonials[${i}]`;
    const o = rec(item, at);
    const t: Testimonial = {
      id: str(o.id, `${at}.id`),
      author: str(o.author, `${at}.author`),
      role: str(o.role, `${at}.role`),
      quote: str(o.quote, `${at}.quote`),
    };
    if (o.company !== undefined) t.company = str(o.company, `${at}.company`);
    if (o.rating !== undefined) {
      const r = int(o.rating, `${at}.rating`);
      if (r < 1 || r > 5) throw new Error(`${at}.rating must be 1 to 5`);
      t.rating = r;
    }
    return t;
  });
  return uniqueIds(out, "Testimonials");
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseAvailability(raw: unknown): Availability {
  const o = rec(raw, "Availability");
  const slotMinutes = int(o.slotMinutes, "slotMinutes");
  if (slotMinutes < 1 || slotMinutes > 480) {
    throw new Error("slotMinutes must be 1 to 480");
  }
  const weekly = arr(o.weekly, "weekly").map((w, i) => {
    const at = `weekly[${i}]`;
    const r = rec(w, at);
    const day = int(r.day, `${at}.day`);
    if (day < 0 || day > 6) throw new Error(`${at}.day must be 0 to 6`);
    const start = str(r.start, `${at}.start`);
    const end = str(r.end, `${at}.end`);
    if (!TIME_RE.test(start) || !TIME_RE.test(end)) {
      throw new Error(`${at} times must be zero-padded HH:MM`);
    }
    if (start >= end) throw new Error(`${at}.start must be before end`);
    return { day, start, end };
  });
  const blackoutDates = arr(o.blackoutDates, "blackoutDates").map((d, i) => {
    if (typeof d !== "string" || !isISODate(d)) {
      throw new Error(`blackoutDates[${i}] must be a real YYYY-MM-DD date`);
    }
    return d;
  });
  return {
    timezone: str(o.timezone, "timezone"),
    weekly,
    slotMinutes,
    blackoutDates,
  };
}

export function parseReferences(raw: unknown): Reference[] {
  const list = arr(raw, "References");
  if (list.length !== 3) {
    throw new Error(`References: expected exactly 3, got ${list.length}`);
  }
  return uniqueIds(
    list.map((item, i): Reference => {
      const at = `references[${i}]`;
      const o = rec(item, at);
      return {
        id: str(o.id, `${at}.id`),
        name: str(o.name, `${at}.name`),
        role: str(o.role, `${at}.role`),
        relation: str(o.relation, `${at}.relation`),
      };
    }),
    "References",
  );
}

export function parseVanceProfile(raw: unknown): VanceProfile {
  const o = rec(raw, "Profile");
  const bio = arr(o.bio, "bio").map((p, i) => str(p, `bio[${i}]`));
  if (bio.length < 2) throw new Error("bio needs at least 2 paragraphs");
  const timeline = arr(o.timeline, "timeline").map((t, i): TimelineEntry => {
    const at = `timeline[${i}]`;
    const r = rec(t, at);
    return {
      year: int(r.year, `${at}.year`),
      title: str(r.title, `${at}.title`),
      detail: str(r.detail, `${at}.detail`),
    };
  });
  for (let i = 1; i < timeline.length; i++) {
    if (timeline[i].year < timeline[i - 1].year) {
      throw new Error("timeline must be in ascending year order");
    }
  }
  const certifications = uniqueIds(
    arr(o.certifications, "certifications").map((c, i): Certification => {
      const at = `certifications[${i}]`;
      const r = rec(c, at);
      return {
        id: str(r.id, `${at}.id`),
        name: str(r.name, `${at}.name`),
        issuer: str(r.issuer, `${at}.issuer`),
        year: int(r.year, `${at}.year`),
      };
    }),
    "Certifications",
  );
  const heroRaw = rec(o.hero, "hero");
  const headline = arr(heroRaw.headline, "hero.headline").map((l, i) =>
    str(l, `hero.headline[${i}]`),
  );
  if (headline.length < 1 || headline.length > 3) {
    throw new Error("hero.headline needs 1 to 3 lines");
  }
  headline.forEach((l, i) => {
    if (l.length > 18) {
      throw new Error(`hero.headline[${i}] must be 18 characters or fewer`);
    }
  });
  const stats = arr(heroRaw.stats, "hero.stats").map((s, i): VanceStat => {
    const at = `hero.stats[${i}]`;
    const r = rec(s, at);
    return {
      value: str(r.value, `${at}.value`),
      label: str(r.label, `${at}.label`),
    };
  });
  if (stats.length !== 3) throw new Error("hero.stats needs exactly 3 stats");
  const profile: VanceProfile = {
    positioning: str(o.positioning, "positioning"),
    hero: { eyebrow: str(heroRaw.eyebrow, "hero.eyebrow"), headline, stats },
    bio,
    timeline,
    certifications,
  };
  if (o.portrait !== undefined)
    profile.portrait = parseImage(o.portrait, "portrait");
  return profile;
}

function httpsUrl(v: unknown, field: string): string {
  const s = str(v, field);
  if (!s.startsWith("https://"))
    throw new Error(`${field} must be an https URL`);
  return s;
}

export function parsePhotoCredits(raw: unknown): PhotoCredit[] {
  const list = arr(raw, "Credits");
  return uniqueIds(
    list.map((item, i): PhotoCredit => {
      const at = `credits[${i}]`;
      const o = rec(item, at);
      return {
        id: str(o.id, `${at}.id`),
        title: str(o.title, `${at}.title`),
        author: str(o.author, `${at}.author`),
        licence: str(o.licence, `${at}.licence`),
        licenceUrl: httpsUrl(o.licenceUrl, `${at}.licenceUrl`),
        sourceUrl: httpsUrl(o.sourceUrl, `${at}.sourceUrl`),
      };
    }),
    "Credits",
  );
}
