"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { PHOTO_ACCEPT, validatePhotoFiles } from "@/lib/uploads";
import type { PhotoMeta } from "@/lib/types";
import { SimulatedBadge } from "./SimulatedBadge";

/** A chosen photo: its metadata plus a blob URL for the in-browser preview. */
export type PhotoUpload = PhotoMeta & { id: string; url: string };

function sizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

let counter = 0;
const nextId = () => `photo-${(counter += 1)}`;

/**
 * Photo picker with in-browser previews. Files are validated (type, size, count)
 * and shown from blob URLs; nothing is read into the page state beyond their
 * metadata and nothing is sent anywhere.
 */
export function UploadPreview({
  id,
  label,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  value: PhotoUpload[];
  onChange: (next: PhotoUpload[]) => void;
  error?: string;
}) {
  const [rejections, setRejections] = useState<string[]>([]);
  const [failed, setFailed] = useState<string[]>([]);
  const urls = useRef<Set<string>>(new Set());

  // Release object URLs as photos leave the list, and all of them on unmount.
  useEffect(() => {
    const now = new Set(value.map((p) => p.url));
    for (const url of urls.current) {
      if (!now.has(url)) URL.revokeObjectURL(url);
    }
    urls.current = now;
  }, [value]);
  useEffect(() => {
    return () => {
      // The set is replaced on every change, so read it when unmounting.
      for (const url of urls.current) URL.revokeObjectURL(url);
    };
  }, []);

  function pick(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const incoming = files.map((file) => ({
      file,
      name: file.name,
      size: file.size,
      type: file.type,
    }));
    const { accepted, rejected } = validatePhotoFiles(value, incoming);
    setRejections(rejected.map((r) => r.message));
    if (accepted.length === 0) return;
    onChange([
      ...value,
      ...accepted.map((a) => ({
        id: nextId(),
        name: a.name,
        size: a.size,
        type: a.type,
        url: URL.createObjectURL(a.file),
      })),
    ]);
  }

  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const messages = [...(error ? [error] : []), ...rejections];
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
        JPEG, PNG or WebP, up to 10 MB each, up to 5 photos. Previews stay in
        this browser; nothing is uploaded.
      </p>
      <input
        id={id}
        type="file"
        multiple
        accept={PHOTO_ACCEPT}
        onChange={pick}
        aria-invalid={messages.length > 0 ? "true" : undefined}
        aria-describedby={messages.length > 0 ? `${hintId} ${errorId}` : hintId}
        className="border-border bg-bg text-fg rounded-theme aria-invalid:border-danger min-h-11 w-full border px-3 py-2 text-base file:bg-accent file:text-accent-fg file:rounded-theme file:mr-3 file:min-h-8 file:border-0 file:px-3"
      />
      {messages.length > 0 ? (
        <div id={errorId} className="text-danger flex flex-col gap-0.5 text-sm">
          {messages.map((m) => (
            <p key={m}>
              <span className="sr-only">Error: </span>
              {m}
            </p>
          ))}
        </div>
      ) : null}
      {value.length > 0 ? (
        <ul
          aria-label="Attached photos"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {value.map((p) => (
            <li
              key={p.id}
              className="border-border flex min-w-0 flex-col gap-2 border p-2"
            >
              <div className="bg-surface text-muted relative aspect-[3/2] w-full overflow-hidden">
                {failed.includes(p.id) ? (
                  <span className="absolute inset-0 flex items-center justify-center text-sm">
                    Preview unavailable
                  </span>
                ) : (
                  // A blob: URL cannot go through next/image; the preview is a plain img.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.url}
                    alt={`Preview of ${p.name}`}
                    onError={() => setFailed((f) => [...f, p.id])}
                    className="size-full object-cover"
                  />
                )}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 text-sm">
                  <span className="break-all">{p.name}</span>{" "}
                  <span className="text-muted">{sizeLabel(p.size)}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${p.name}`}
                  onClick={() => onChange(value.filter((x) => x.id !== p.id))}
                  className="border-border hover:bg-surface rounded-theme min-h-11 shrink-0 border px-3 text-sm"
                >
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
