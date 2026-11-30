import { isInNyc } from "./map";
import { arr, parseImage, parseProjects, rec, str, uniqueIds } from "./parse";
import type {
  CaseStudy,
  CaseStudyMetric,
  HalvorsenFormOptions,
  HalvorsenHome,
  HalvorsenTaxonomy,
  Option,
  Project,
  Service,
  Stat,
} from "./types";

export const BOROUGHS = [
  "Brooklyn",
  "Manhattan",
  "Queens",
  "Bronx",
  "Staten Island",
] as const;

export function parseHalvorsenProjects(raw: unknown): Project[] {
  const projects = parseProjects(raw, "halvorsen");
  const slugs = new Set<string>();
  projects.forEach((p, i) => {
    const at = `projects[${i}]`;
    if (slugs.has(p.slug)) throw new Error(`${at}: duplicate slug "${p.slug}"`);
    slugs.add(p.slug);
    if (!p.sector) throw new Error(`${at}.sector is required`);
    if (!p.borough || !(BOROUGHS as readonly string[]).includes(p.borough)) {
      throw new Error(`${at}.borough must be one of ${BOROUGHS.join(", ")}`);
    }
    if (!p.valueBand) throw new Error(`${at}.valueBand is required`);
    if (p.sqft === undefined) throw new Error(`${at}.sqft is required`);
    if (p.lat === undefined || p.lng === undefined || !isInNyc(p.lat, p.lng)) {
      throw new Error(`${at}.lat/lng must be inside New York City`);
    }
  });
  return projects;
}

function strList(v: unknown, field: string, min = 1): string[] {
  const list = arr(v, field).map((x, i) => str(x, `${field}[${i}]`));
  if (list.length < min) throw new Error(`${field} needs at least ${min} item`);
  return list;
}

export function parseCaseStudies(
  raw: unknown,
  projects: Project[],
): CaseStudy[] {
  const ids = new Set(projects.map((p) => p.id));
  const slugs = new Set<string>();
  return arr(raw, "CaseStudies").map((item, i): CaseStudy => {
    const at = `caseStudies[${i}]`;
    const o = rec(item, at);
    const slug = str(o.slug, `${at}.slug`);
    if (slugs.has(slug)) throw new Error(`${at}: duplicate slug "${slug}"`);
    slugs.add(slug);
    const projectId = str(o.projectId, `${at}.projectId`);
    if (!ids.has(projectId)) {
      throw new Error(`${at}.projectId "${projectId}" is not a known project`);
    }
    return {
      slug,
      projectId,
      title: str(o.title, `${at}.title`),
      client: str(o.client, `${at}.client`),
      deck: str(o.deck, `${at}.deck`),
      challenge: strList(o.challenge, `${at}.challenge`),
      approach: strList(o.approach, `${at}.approach`),
      metrics: arr(o.metrics, `${at}.metrics`).map((m, j): CaseStudyMetric => {
        const r = rec(m, `${at}.metrics[${j}]`);
        const metric: CaseStudyMetric = {
          value: str(r.value, `${at}.metrics[${j}].value`),
          label: str(r.label, `${at}.metrics[${j}].label`),
        };
        if (r.detail !== undefined) {
          metric.detail = str(r.detail, `${at}.metrics[${j}].detail`);
        }
        return metric;
      }),
    };
  });
}

export function parseTaxonomy(raw: unknown): HalvorsenTaxonomy {
  const o = rec(raw, "Taxonomy");
  return {
    sectors: strList(o.sectors, "sectors"),
    boroughs: strList(o.boroughs, "boroughs"),
    valueBands: strList(o.valueBands, "valueBands"),
  };
}

export function parseHome(raw: unknown, projects: Project[]): HalvorsenHome {
  const o = rec(raw, "Home");
  const hero = rec(o.hero, "hero");
  const ids = new Set(projects.map((p) => p.id));
  const featuredProjectIds = strList(
    o.featuredProjectIds,
    "featuredProjectIds",
  );
  for (const id of featuredProjectIds) {
    if (!ids.has(id))
      throw new Error(`featuredProjectIds: unknown project "${id}"`);
  }
  const headline = strList(hero.headline, "hero.headline");
  if (headline.length !== 3) {
    throw new Error("hero.headline must be exactly 3 lines");
  }
  headline.forEach((line, i) => {
    if (line.length > 14) {
      throw new Error(`hero.headline[${i}] must be at most 14 characters`);
    }
  });
  return {
    hero: {
      eyebrow: str(hero.eyebrow, "hero.eyebrow"),
      headline,
      subhead: str(hero.subhead, "hero.subhead"),
      image: parseImage(hero.image, "hero.image"),
    },
    stats: arr(o.stats, "stats").map((s, i): Stat => {
      const r = rec(s, `stats[${i}]`);
      return {
        value: str(r.value, `stats[${i}].value`),
        label: str(r.label, `stats[${i}].label`),
      };
    }),
    services: uniqueIds(
      arr(o.services, "services").map((s, i): Service => {
        const r = rec(s, `services[${i}]`);
        return {
          id: str(r.id, `services[${i}].id`),
          title: str(r.title, `services[${i}].title`),
          summary: str(r.summary, `services[${i}].summary`),
        };
      }),
      "Services",
    ),
    featuredProjectIds,
  };
}

function options(raw: unknown, field: string): Option[] {
  const list = arr(raw, field).map((x, i): Option => {
    const r = rec(x, `${field}[${i}]`);
    return {
      value: str(r.value, `${field}[${i}].value`),
      label: str(r.label, `${field}[${i}].label`),
    };
  });
  if (new Set(list.map((o) => o.value)).size !== list.length) {
    throw new Error(`${field}: duplicate option value`);
  }
  return list;
}

export function parseFormOptions(raw: unknown): HalvorsenFormOptions {
  const o = rec(raw, "FormOptions");
  return {
    deliveryMethods: options(o.deliveryMethods, "deliveryMethods"),
    trades: options(o.trades, "trades"),
    glLimits: options(o.glLimits, "glLimits"),
    unionStatuses: options(o.unionStatuses, "unionStatuses"),
  };
}
