import Link from "next/link";
import { agents } from "../../../content/agents";
import { businessFunctions } from "../../../content/functions";
import { industries } from "../../../content/industries";
import { methodSteps } from "../../../content/method";
import { ROI_DEFAULTS, computeRoi } from "../../../core/roi";
import { formatHours } from "../../../core/format";
import { IllustrativeLabel } from "../../../ui/IllustrativeLabel";
import { SystemsMap } from "./SystemsMap";
import { buildSystemsMap } from "./systems-map";

const departments = buildSystemsMap(businessFunctions, agents);

// Illustrative input: the Estimate step's own defaults, run through the core ROI function.
const roi = computeRoi(ROI_DEFAULTS);
const hoursSaved = roi.ok ? formatHours(roi.value.annualHoursSaved) : null;

const proof = [
  { value: String(agents.length), label: "example agents in the catalog" },
  { value: String(industries.length), label: "example industries covered" },
  ...(hoursSaved
    ? [{ value: hoursSaved, label: "hours a year saved in the default estimate" }]
    : []),
];

const offering = [
  { title: "Design the agent", stepId: "design" },
  { title: "Build and pilot it", stepId: "pilot" },
  { title: "Hand it over", stepId: "scale" },
].map((o) => ({ ...o, summary: methodSteps.find((s) => s.id === o.stepId)?.summary ?? "" }));

const primary =
  "inline-flex min-h-11 items-center bg-bp-accent px-8 py-5 font-bp-sans font-semibold text-bp-accent-ink";
const secondary =
  "inline-flex min-h-11 items-center bg-bp-secondary px-8 py-5 font-bp-sans font-semibold text-bp-secondary-ink";

export function BlueprintHome() {
  return (
    <div>
      <section className="bg-bp-paper-raised px-5 py-12 lg:px-12 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div>
            <p className="font-bp-sans text-sm font-semibold tracking-widest text-bp-accent-text uppercase">
              Blueprint / Overview
            </p>
            <h1 className="mt-4 max-w-3xl font-bp-serif text-4xl leading-tight font-bold lg:text-5xl">
              AI agents that take on the work your teams repeat.
            </h1>
            <p className="mt-5 max-w-prose text-lg text-bp-ink-muted">
              BMTech designs, builds and hands over agentic AI for routine work in sales, support,
              finance, operations, HR and IT, with a person reviewing what matters.
            </p>
            <p className="mt-8 flex flex-wrap gap-4">
              <Link href="/blueprint/catalog" className={primary}>
                Browse the catalog
              </Link>
              <Link href="/blueprint/assess" className={secondary}>
                Estimate your return
              </Link>
            </p>
          </div>
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 400 320"
            className="hidden h-auto w-full text-bp-secondary lg:block"
          >
            <defs>
              <pattern id="bp-hero-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="currentColor" strokeOpacity="0.18" />
              </pattern>
            </defs>
            <rect width="400" height="320" fill="url(#bp-hero-grid)" />
            <g fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="40" y="60" width="100" height="60" />
              <rect x="260" y="40" width="100" height="60" />
              <rect x="150" y="200" width="100" height="60" />
              <path d="M140 90H260M90 120V230H150M310 100V230H250" strokeOpacity="0.7" />
            </g>
            <g fill="#bd4257">
              <rect x="134" y="84" width="12" height="12" />
              <rect x="254" y="84" width="12" height="12" />
              <rect x="244" y="224" width="12" height="12" />
            </g>
          </svg>
        </div>
      </section>

      <div className="px-5 lg:px-12">
        <section aria-labelledby="proof-title" className="mt-12">
          <h2 id="proof-title" className="sr-only">
            At a glance
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {proof.map((p) => (
              <li key={p.label} className="border border-bp-rule p-6">
                <p className="font-bp-serif text-5xl font-bold text-bp-secondary">{p.value}</p>
                <p className="mt-2 text-bp-ink-muted">{p.label}</p>
                <IllustrativeLabel className="mt-4 inline-block border border-bp-rule-strong px-2 py-0.5 font-bp-mono text-xs text-bp-ink-muted" />
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="offer-title" className="mt-16">
          <h2 id="offer-title" className="font-bp-serif text-3xl font-bold">
            From design to handover
          </h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3">
            {offering.map((o, i) => (
              <li key={o.title} className="border-t-4 border-bp-accent pt-4">
                <p className="font-bp-mono text-sm text-bp-ink-muted">0{i + 1}</p>
                <h3 className="mt-1 font-bp-serif text-xl font-bold">{o.title}</h3>
                <p className="mt-2 text-bp-ink-muted">{o.summary}</p>
              </li>
            ))}
          </ol>
        </section>

        <SystemsMap departments={departments} />
      </div>

      <section
        aria-labelledby="cta-title"
        className="mt-16 bg-bp-secondary px-5 py-14 text-bp-secondary-ink lg:px-12 lg:py-20"
      >
        <h2 id="cta-title" className="max-w-2xl font-bp-serif text-3xl font-bold lg:text-4xl">
          See where agents could take on your repeat work.
        </h2>
        <p className="mt-6">
          <Link
            href="/blueprint/assess"
            className="inline-flex min-h-11 items-center bg-bp-paper px-8 py-5 font-bp-sans font-semibold text-bp-secondary"
          >
            Start the assessment
          </Link>
        </p>
      </section>
    </div>
  );
}
