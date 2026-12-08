export type Band = "Foundations" | "Emerging" | "Ready";

export interface BusinessFunction {
  id: string;
  name: string;
  summary: string;
}

export interface Agent {
  id: string;
  slug: string;
  name: string;
  functionId: string;
  summary: string;
  industryIds: string[];
  readinessBands: Band[];
  /** Scripted, simulated steps shown when the agent "runs". */
  scriptedSteps: string[];
}

export interface Industry {
  id: string;
  name: string;
  summary: string;
  painPoints: string[];
}

export interface CaseStudy {
  id: string;
  slug: string;
  title: string;
  industryId: string;
  agentIds: string[];
  summary: string;
  challenge: string;
  approach: string;
  outcome: string;
  illustrative: true;
}

export interface Tag {
  id: string;
  name: string;
}

export interface Article {
  id: string;
  slug: string;
  title: string;
  summary: string;
  tagIds: string[];
  /** Fixed ISO date, YYYY-MM-DD. */
  date: string;
  readingMinutes: number;
  /** Plain-text paragraphs. */
  body: string[];
  illustrative: true;
}

export interface MethodStep {
  id: string;
  order: number;
  name: string;
  summary: string;
  deliverables: string[];
}

export interface Credential {
  id: string;
  title: string;
  summary: string;
  illustrative: true;
}

export interface ContentGraph {
  agents: Agent[];
  industries: Industry[];
  caseStudies: CaseStudy[];
  articles: Article[];
  tags: Tag[];
  methodSteps: MethodStep[];
  credentials: Credential[];
  businessFunctions: BusinessFunction[];
}

/** An array known to hold at least two items, so fixed indexes 0 and 1 are safe under noUncheckedIndexedAccess. */
export type AtLeastTwo<T> = [T, T, ...T[]];

export type Dimension = "process" | "data" | "systems" | "team" | "risk";

export interface AssessmentQuestion {
  id: string;
  dimension: Dimension;
  prompt: string;
  /** Four answers, ordered from least (scores 0) to most mature (scores 3). */
  options: [string, string, string, string];
}
