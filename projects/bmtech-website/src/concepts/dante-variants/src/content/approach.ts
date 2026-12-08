export interface ApproachStage {
  n: number;
  id: string;
  title: string;
  summary: string;
  /** Placeholder ids referenced by this stage's copy. */
  placeholders?: string[];
}

export const approach: ApproachStage[] = [
  {
    n: 1,
    id: "discovery",
    title: "Discovery and teardown",
    summary:
      "A working session with the person who runs the process. You get a written process map and a baseline of how much time the process takes your team today, and you keep it either way.",
  },
  {
    n: 2,
    id: "agree",
    title: "Agree the result",
    summary:
      "One number, a baseline, a target and a test method, in writing. If we can't agree on a fair test, we don't build.",
  },
  {
    n: 3,
    id: "prototype",
    title: "Prototype on real examples",
    summary:
      "A working agent on your sample data, within weeks. It shows the exceptions early.",
    placeholders: ["PH-14"],
  },
  {
    n: 4,
    id: "build",
    title: "Production build",
    summary:
      "Locked expected results, automated gates, human-approval paths, security review, and deployment to your accounts.",
  },
  {
    n: 5,
    id: "handover",
    title: "Handover and support",
    summary:
      "Credentials, docs, prompts and training. Support is month to month and optional.",
  },
];
