"use client";

import {
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Image from "next/image";
import type { ImageRef } from "@/lib/types";

const STEP = 5;
/** Horizontal travel before a touch becomes a drag, so a vertical swipe can scroll the page. */
const TOUCH_SLOP = 6;

const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/**
 * Before/after comparison. `value` is the share of the frame, from the left, that
 * shows the "before" photo. Drag with a mouse or finger, click to jump, or use the
 * arrow, Home and End keys on the handle.
 */
export function BeforeAfterSlider({
  before,
  after,
  label,
  initial = 50,
  sizes = "(min-width: 1024px) 50vw, 100vw",
}: {
  before: ImageRef;
  after: ImageRef;
  label: string;
  initial?: number;
  sizes?: string;
}) {
  const [value, setValue] = useState(clamp(initial));
  const frame = useRef<HTMLDivElement>(null);
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; startX: number; moved: boolean } | null>(
    null,
  );

  function valueAt(clientX: number): number {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return value;
    return clamp(((clientX - rect.left) / rect.width) * 100);
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { id: e.pointerId, startX: e.clientX, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    handle.current?.focus({ preventScroll: true });
    // A mouse press jumps at once; a touch waits to tell a swipe from a drag.
    if (e.pointerType !== "touch") {
      drag.current.moved = true;
      setValue(valueAt(e.clientX));
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < TOUCH_SLOP) return;
    d.moved = true;
    setValue(valueAt(e.clientX));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    // A touch that never moved is a tap: jump to it.
    if (!d.moved) setValue(valueAt(e.clientX));
  }

  function onPointerCancel(e: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id === e.pointerId) drag.current = null;
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    let next: number;
    switch (e.key) {
      case "ArrowRight":
      case "ArrowUp":
        next = value + STEP;
        break;
      case "ArrowLeft":
      case "ArrowDown":
        next = value - STEP;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
      default:
        return;
    }
    e.preventDefault();
    setValue(clamp(next));
  }

  return (
    <div
      ref={frame}
      data-slider-frame
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      className="bg-surface relative aspect-[3/2] w-full cursor-ew-resize touch-pan-y select-none"
    >
      <div className="absolute inset-0 overflow-hidden">
        <Image
          src={after.src}
          alt={after.alt}
          fill
          sizes={sizes}
          draggable={false}
          className="object-cover"
        />
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - value}% 0 0)` }}
        >
          <Image
            src={before.src}
            alt={before.alt}
            fill
            sizes={sizes}
            draggable={false}
            className="object-cover"
          />
        </div>
        <span className="bg-bg text-fg pointer-events-none absolute bottom-3 left-3 px-2 py-1 text-sm font-semibold">
          Before
        </span>
        <span className="bg-accent text-accent-fg pointer-events-none absolute right-3 bottom-3 px-2 py-1 text-sm font-semibold">
          After
        </span>
      </div>
      <div
        aria-hidden="true"
        className="bg-bg pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2"
        style={{ left: `${value}%` }}
      />
      <div
        ref={handle}
        role="slider"
        tabIndex={0}
        aria-label={`${label}: before and after`}
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`Before ${value}%, after ${100 - value}%`}
        onKeyDown={onKeyDown}
        className="bg-bg text-accent border-accent absolute top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center border-2"
        style={{ left: `clamp(1.375rem, ${value}%, calc(100% - 1.375rem))` }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="square"
        >
          <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />
        </svg>
      </div>
    </div>
  );
}
