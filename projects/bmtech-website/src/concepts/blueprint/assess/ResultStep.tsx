"use client";

import Link from "next/link";
import {
  agents,
  businessFunctions,
  dimensionLabels,
  dimensionRecommendations,
  industries,
} from "../../../content";
import type { AssessmentResult } from "../../../core/assessment";
import type { IntakeAnswers } from "../../../core/flow";
import { SimulatedBadge } from "../../../ui/SimulatedBadge";
import { btn, btnPrimary, h2Class } from "./ui";

interface Props {
  result: AssessmentResult;
  intake: IntakeAnswers;
  registerHeading: (node: HTMLHeadingElement | null) => void;
  onEdit: () => void;
  onBook: () => void;
}

export function ResultStep({ result, intake, registerHeading, onEdit, onBook }: Props) {
  const industry = industries.find((i) => i.id === intake.industryId)?.name ?? "";
  const fn = businessFunctions.find((f) => f.id === intake.functionId)?.name ?? "";
  const suggested = result.suggestedAgentIds
    .map((id) => agents.find((a) => a.id === id))
    .filter((a) => a !== undefined);

  return (
    <section data-testid="step-result" aria-labelledby="h-result" className="mt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="h-result" ref={registerHeading} tabIndex={-1} className={h2Class}>
          Result
        </h2>
        <SimulatedBadge className="rounded-bp border border-bp-ink px-2 font-bp-mono text-xs" />
      </div>
      <div className="mt-4 max-w-3xl rounded-bp border border-bp-rule bg-bp-paper-raised p-5">
        <p className="text-sm text-bp-ink-muted">Readiness score</p>
        <p data-testid="result-score" className="font-bp-mono text-4xl">
          {result.score} / 100
        </p>
        <p className="mt-2">
          Band: <strong data-testid="result-band">{result.band}</strong>
        </p>
      </div>

      <h3 className="mt-8 font-bp-serif text-xl font-semibold">By area</h3>
      <ul className="mt-3 grid max-w-3xl gap-3 sm:grid-cols-2">
        {result.dimensions.map((d) => (
          <li
            key={d.id}
            data-testid={`dimension-${d.id}`}
            className="rounded-bp border border-bp-rule p-3"
          >
            <span className="block">{dimensionLabels[d.id]}</span>
            <span className="font-bp-mono text-lg">
              {d.score} / {d.max}
            </span>
          </li>
        ))}
      </ul>

      <h3 className="mt-8 font-bp-serif text-xl font-semibold">Where to focus first</h3>
      <ul className="mt-3 max-w-prose space-y-3">
        {result.lowest.map((d) => (
          <li key={d} data-testid={`recommendation-${d}`}>
            <strong>{dimensionLabels[d]}.</strong> {dimensionRecommendations[d]}
          </li>
        ))}
      </ul>

      <h3 className="mt-8 font-bp-serif text-xl font-semibold">Suggested agents</h3>
      <ul className="mt-3 grid max-w-3xl gap-3 sm:grid-cols-3">
        {suggested.map((a) => (
          <li
            key={a.id}
            data-testid={`suggested-agent-${a.id}`}
            className="rounded-bp border border-bp-rule bg-bp-paper-raised p-3"
          >
            <Link
              href={`/blueprint/catalog/agents/${a.slug}`}
              className="inline-flex min-h-11 items-center font-medium underline decoration-bp-rule underline-offset-4 hover:decoration-bp-ink"
            >
              {a.name}
            </Link>
            <p className="text-sm text-bp-ink-muted">{a.summary}</p>
          </li>
        ))}
      </ul>

      <h3 className="mt-8 font-bp-serif text-xl font-semibold">Your answers</h3>
      <dl
        data-testid="intake-echo"
        className="mt-3 grid max-w-3xl gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr]"
      >
        <dt className="text-bp-ink-muted">Industry</dt>
        <dd>{industry}</dd>
        <dt className="text-bp-ink-muted">Function</dt>
        <dd>{fn}</dd>
        <dt className="text-bp-ink-muted">Team size</dt>
        <dd>{intake.teamSize ?? "Not chosen"}</dd>
        <dt className="text-bp-ink-muted">Goal</dt>
        <dd>{intake.goal ?? "Not chosen"}</dd>
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={onBook} className={btnPrimary}>
          Book a consultation
        </button>
        <button type="button" onClick={onEdit} className={btn}>
          Edit answers
        </button>
      </div>
    </section>
  );
}
