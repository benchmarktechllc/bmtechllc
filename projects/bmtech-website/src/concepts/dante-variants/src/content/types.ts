export type SolutionSlug =
  | "intake-triage"
  | "knowledge-assistant"
  | "document-intelligence"
  | "ops-dashboards"
  | "research-digests"
  | "build-handover";

export type DemoId = "ask" | "triage" | "extract" | "mapper";

export type IndustrySlug = "construction" | "professional-services" | "back-office" | "other";

export interface RoiPreset {
  people: number;
  hours: number;
  share: number;
}
