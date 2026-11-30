"use client";

import type { ChangeEvent } from "react";
import type { AttachmentMeta } from "@/lib/types";
import { SimulatedBadge } from "./SimulatedBadge";

function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * File picker that keeps names and sizes only. The files themselves are never
 * read, previewed or sent.
 */
export function AttachmentField({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: AttachmentMeta[];
  onChange: (next: AttachmentMeta[]) => void;
  error?: string;
}) {
  function pick(e: ChangeEvent<HTMLInputElement>) {
    const picked: AttachmentMeta[] = Array.from(e.target.files ?? []).map(
      (f) => ({ name: f.name, size: f.size }),
    );
    e.target.value = "";
    const seen = new Set(value.map((a) => `${a.name}:${a.size}`));
    const fresh = picked.filter((a) => !seen.has(`${a.name}:${a.size}`));
    if (fresh.length > 0) onChange([...value, ...fresh]);
  }

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-x-2">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <span className="text-muted text-sm">optional</span>
        <SimulatedBadge />
      </div>
      <p id={hintId} className="text-muted text-sm">
        File names only; nothing is uploaded.
      </p>
      <input
        id={id}
        type="file"
        multiple
        onChange={pick}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${hintId} ${errorId}` : hintId}
        className="border-border bg-bg text-fg rounded-theme aria-invalid:border-danger min-h-11 w-full border px-3 py-2 text-base file:bg-accent file:text-accent-fg file:rounded-theme file:mr-3 file:min-h-8 file:border-0 file:px-3"
      />
      {error ? (
        <p id={errorId} className="text-danger text-sm">
          <span className="sr-only">Error: </span>
          {error}
        </p>
      ) : null}
      {value.length > 0 ? (
        <ul aria-label="Attached files" className="flex flex-col gap-1">
          {value.map((a) => (
            <li
              key={`${a.name}:${a.size}`}
              className="border-border flex items-center justify-between gap-3 border-b py-1"
            >
              <span className="min-w-0">
                <span className="break-all">{a.name}</span>{" "}
                <span className="text-muted text-sm">{sizeLabel(a.size)}</span>
              </span>
              <button
                type="button"
                aria-label={`Remove ${a.name}`}
                onClick={() =>
                  onChange(
                    value.filter(
                      (x) => !(x.name === a.name && x.size === a.size),
                    ),
                  )
                }
                className="border-border hover:bg-surface rounded-theme min-h-11 shrink-0 border px-3 text-sm"
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
