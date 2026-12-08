export interface SecurityItem {
  id: string;
  title: string;
  body: string;
}

export const security: SecurityItem[] = [
  {
    id: "no-training",
    title: "Your data stays out of model training",
    body: "We use business API plans that keep your content out of model training. You'll see every model provider in the project data map before you sign.",
  },
  {
    id: "least-access",
    title: "We ask for the smallest access we need",
    body: "Access sits in accounts you control. You can turn it off without waiting for us.",
  },
  {
    id: "human-decisions",
    title: "People keep the important decisions",
    body: "A person approves anything that leaves the company, moves money, or changes an important record.",
  },
  {
    id: "unclear-cases",
    title: "Unclear cases don't get buried",
    body: "Unreadable file? Bad match? Strange model response? The workflow sends it to a person and explains what went wrong.",
  },
  {
    id: "retention",
    title: "You choose how long data stays around",
    body: "We agree on retention before work starts and delete our working copies when asked. You'll also get the subprocessor list up front.",
  },
  {
    id: "leave",
    title: "You can leave with a working system",
    body: "The accounts, setup notes, workflow rules, and prompts belong to you. You can end support and keep the system running in your own accounts.",
  },
];
