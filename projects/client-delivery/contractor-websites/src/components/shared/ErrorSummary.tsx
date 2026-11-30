"use client";

import type { MouseEvent, Ref } from "react";

export interface ErrorItem {
  /** Id of the field (or fieldset) the message belongs to. */
  id: string;
  message: string;
}

function focusTarget(e: MouseEvent<HTMLAnchorElement>, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (el instanceof HTMLFieldSetElement) {
    el.querySelector<HTMLElement>("input, select, textarea")?.focus();
  } else {
    el.focus();
  }
}

/** Lists every form error with a link to its field. Focus it after a failed submit. */
export function ErrorSummary({
  items,
  ref,
}: {
  items: ErrorItem[];
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="border-danger bg-surface rounded-theme border-2 p-4"
    >
      <h2 className="font-heading text-danger text-lg">There is a problem</h2>
      <ul className="mt-2 flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={(e) => focusTarget(e, item.id)}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {item.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
