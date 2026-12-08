export interface FaqItem {
  id: string;
  q: string;
  /** First sentence is the direct answer. */
  a: string[];
}

export const faq: FaqItem[] = [
  {
    id: "new",
    q: "You're new. Why should we hire you?",
    a: [
      "Judge us by what we'll put in writing. You'll see the result and the test first. The fixed price and handover plan follow before the build starts.",
      "If you need a long client list before you'll consider a firm, we're probably too early for you. That's fair.",
    ],
  },
  {
    id: "fails",
    q: "What happens if it doesn't work?",
    a: [
      "If the build misses the agreed result, we say so plainly and work out with you what to change. You can stop at any point and keep everything delivered so far.",
      "We need the agreed access, sample data, and answers from your team while we work. If those disappear, the test date moves too.",
    ],
  },
  {
    id: "replace",
    q: "Are you here to replace our staff?",
    a: [
      "No, and we turn down engagements whose stated goal is cutting headcount. The work we remove is the clerical layer around your team's judgement.",
      "In practice the people who ran the process become the people who run the workflow and handle the exceptions.",
    ],
  },
  {
    id: "cost",
    q: "How much does it cost?",
    a: [
      "You'll get a fixed price after the teardown. It changes only when you approve a change in scope.",
      "The quote also shows the expected model fees, software subscriptions, and upkeep, so nothing hides in a footnote.",
    ],
  },
  {
    id: "time",
    q: "How long will it take?",
    a: [
      "The teardown takes one working session. The write-up follows within a few days, and a first build is planned in weeks.",
      "If the process looks too large for that schedule, we'll say so in the teardown and cut the scope before it turns into a sprawling programme.",
    ],
  },
  {
    id: "owner",
    q: "Who owns the system?",
    a: [
      "You do. We build in accounts you control and hand over the credentials, workflow rules, prompts, and notes.",
      "Support runs month to month. You can stop it and keep using the system.",
    ],
  },
];
