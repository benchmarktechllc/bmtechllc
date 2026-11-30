"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import Image from "next/image";
import type { GalleryTab } from "@/lib/types";

/**
 * Tabbed photo gallery with a lightbox. Tabs follow the ARIA tabs pattern (arrows
 * move and select, only the selected tab is in the tab order). The lightbox is a
 * native modal dialog: Escape closes it, the arrow keys move within the current
 * tab and wrap, and focus returns to the thumbnail that opened it.
 */
export function Gallery({
  tabs,
  label,
}: {
  tabs: GalleryTab[];
  label: string;
}) {
  const uid = useId();
  const [selected, setSelected] = useState(0);
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);

  const tab = tabs[selected];
  const items = tab.items;
  const isOpen = openIndex !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (isOpen && dialog && !dialog.open) dialog.showModal();
  }, [isOpen]);

  function onTabKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    let next: number;
    switch (e.key) {
      case "ArrowRight":
        next = (selected + 1) % tabs.length;
        break;
      case "ArrowLeft":
        next = (selected - 1 + tabs.length) % tabs.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = tabs.length - 1;
        break;
      default:
        return;
    }
    e.preventDefault();
    setSelected(next);
    tabRefs.current[next]?.focus();
  }

  function onDialogKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (openIndex === null) return;
    if (e.key === "ArrowRight") {
      e.preventDefault();
      e.stopPropagation();
      setOpenIndex((openIndex + 1) % items.length);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      e.stopPropagation();
      setOpenIndex((openIndex - 1 + items.length) % items.length);
    }
  }

  function onClosed() {
    setOpenIndex(null);
    opener.current?.focus();
  }

  const current = openIndex !== null ? items[openIndex] : null;
  const navButton =
    "border-bg text-bg hover:bg-bg hover:text-fg min-h-11 min-w-11 border px-4 py-2 text-sm font-medium";

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Gallery categories"
        onKeyDown={onTabKeyDown}
        className="border-border flex flex-wrap gap-x-2 border-b"
      >
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${uid}-tab-${t.id}`}
            aria-selected={i === selected}
            aria-controls={`${uid}-panel`}
            tabIndex={i === selected ? 0 : -1}
            onClick={() => setSelected(i)}
            className="text-muted aria-selected:border-accent aria-selected:text-accent hover:text-fg -mb-px min-h-11 border-b-2 border-transparent px-4 py-2 font-medium"
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${uid}-panel`}
        aria-labelledby={`${uid}-tab-${tab.id}`}
      >
        <ul className="grid gap-6 sm:grid-cols-2">
          {items.map((item, i) => (
            <li key={item.id}>
              <figure className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    opener.current = e.currentTarget;
                    setOpenIndex(i);
                  }}
                  className="bg-surface relative block aspect-[3/2] w-full cursor-zoom-in overflow-hidden"
                >
                  <Image
                    src={item.image.src}
                    alt={item.image.alt}
                    fill
                    sizes="(min-width: 640px) 50vw, 100vw"
                    className="object-cover"
                  />
                </button>
                <figcaption className="text-muted text-sm">
                  {item.caption}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
      <dialog
        ref={dialogRef}
        aria-label="Photo viewer"
        onKeyDown={onDialogKeyDown}
        onClose={onClosed}
        className="bg-fg text-bg m-auto w-[min(100vw,64rem)] max-w-none p-3 backdrop:bg-fg/80 sm:p-6"
      >
        {current ? (
          <div className="flex flex-col gap-4">
            <div
              className="relative mx-auto w-full"
              style={{
                aspectRatio: "3 / 2",
                maxWidth: "min(100%, calc(70dvh * 1.5))",
              }}
            >
              <Image
                src={current.image.src}
                alt={current.image.alt}
                fill
                sizes="100vw"
                className="object-contain"
              />
            </div>
            <div className="flex flex-col gap-1">
              <p aria-live="polite" className="text-sm font-semibold">
                {(openIndex ?? 0) + 1} of {items.length}
              </p>
              <p>{current.caption}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className={navButton}
                onClick={() =>
                  setOpenIndex(
                    ((openIndex ?? 0) - 1 + items.length) % items.length,
                  )
                }
              >
                Previous photo
              </button>
              <button
                type="button"
                className={navButton}
                onClick={() =>
                  setOpenIndex(((openIndex ?? 0) + 1) % items.length)
                }
              >
                Next photo
              </button>
              <button
                type="button"
                className={`${navButton} ml-auto`}
                onClick={() => dialogRef.current?.close()}
              >
                Close
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
