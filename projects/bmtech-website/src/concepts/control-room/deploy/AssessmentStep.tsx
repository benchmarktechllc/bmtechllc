"use client";

import { STEP_TITLES } from "./titles";
import { useState } from "react";
import { assessmentQuestions, dimensionLabels } from "../../../content";
import { DIMENSIONS } from "../../../core/assessment";
import type { AssessmentAnswers } from "../../../core/flow";
import { btn, btnPrimary, h2Class } from "./ui";

interface Props {
  answers: AssessmentAnswers;
  setAnswer: (questionId: string, option: number) => void;
  registerHeading: (node: HTMLHeadingElement | null) => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function AssessmentStep({ answers, setAnswer, registerHeading, onBack, onSubmit }: Props) {
  const [submitted, setSubmitted] = useState(false);
  // After the first submit attempt the list is live: answered questions drop out at once.
  const unanswered = submitted
    ? assessmentQuestions.filter((q) => answers[q.id] === undefined).map((q) => q.id)
    : [];

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const missing = assessmentQuestions.filter((q) => answers[q.id] === undefined).map((q) => q.id);
    if (missing.length === 0) return onSubmit();
    setSubmitted(true);
    const first = missing[0];
    document
      .querySelector<HTMLInputElement>(`[data-testid="q-${first}"] input[type="radio"]`)
      ?.focus();
  };

  return (
    <section data-testid="step-assessment" aria-labelledby="h-assessment" className="mt-8">
      <h2 id="h-assessment" ref={registerHeading} tabIndex={-1} className={h2Class}>
        {STEP_TITLES.assessment}
      </h2>
      <p className="mt-2 max-w-prose text-cr-ink-muted">
        Ten questions in five areas. Choose the answer closest to how things are today.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 max-w-3xl">
        {unanswered.length > 0 && (
          <p
            role="alert"
            data-testid="assessment-error"
            className="mb-5 rounded-cr border border-cr-line-strong bg-cr-surface-raised p-3 font-medium"
          >
            {unanswered.length === 1
              ? "1 question is unanswered."
              : `${unanswered.length} questions are unanswered.`}{" "}
            Answer every question to see your result.
          </p>
        )}
        {DIMENSIONS.map((d) => (
          <div key={d} data-testid={`dimension-group-${d}`} className="mb-8">
            <h3 className="border-b border-cr-line-strong pb-1 text-xl font-semibold">
              {dimensionLabels[d]}
            </h3>
            {assessmentQuestions
              .filter((q) => q.dimension === d)
              .map((q) => (
                <fieldset
                  key={q.id}
                  data-testid={`q-${q.id}`}
                  aria-describedby={unanswered.includes(q.id) ? `q-err-${q.id}` : undefined}
                  className={`mt-4 min-w-0 p-0 ${
                    unanswered.includes(q.id) ? "border-l-4 border-cr-line-strong pl-3" : "border-0"
                  }`}
                >
                  <legend className="mb-2 font-medium">{q.prompt}</legend>
                  {unanswered.includes(q.id) && (
                    <p id={`q-err-${q.id}`} className="mb-2 text-sm font-medium">
                      Please choose an answer.
                    </p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, i) => (
                      <label
                        key={i}
                        className="flex min-h-11 cursor-pointer items-center gap-3 rounded-cr border border-cr-line-strong bg-cr-surface-raised px-3 py-2"
                      >
                        <input
                          type="radio"
                          name={q.id}
                          value={i}
                          checked={answers[q.id] === i}
                          onChange={() => setAnswer(q.id, i)}
                          className="h-5 w-5 shrink-0 accent-cr-accent"
                        />
                        <span>{o}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
          </div>
        ))}
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={onBack} className={btn}>
            Back to intake
          </button>
          <button type="submit" className={btnPrimary}>
            See my result
          </button>
        </div>
      </form>
    </section>
  );
}
