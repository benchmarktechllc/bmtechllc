"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState } from "react";
import { RailNav } from "./RailNav";

export function MobileDrawer() {
  const [open, setOpen] = useState(false);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setOpen(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  function setTrigger(el: HTMLButtonElement | null) {
    triggerRef.current = el;
    // Portal into the concept wrapper so the Blueprint tokens and fonts apply.
    if (el) setContainer(el.closest<HTMLElement>('[data-concept="blueprint"]'));
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        ref={setTrigger}
        className="inline-flex min-h-11 items-center rounded-bp border border-bp-ink px-4 font-bp-sans text-sm"
      >
        Contents
      </Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-bp-ink/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 w-[85vw] max-w-xs overflow-y-auto border-r border-bp-rule bg-bp-paper p-5 text-bp-ink motion-safe:transition-opacity motion-safe:duration-(--bp-duration) motion-safe:ease-bp motion-safe:starting:opacity-0"
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="font-bp-mono text-sm text-bp-ink-muted">Contents</Dialog.Title>
            <Dialog.Close className="min-h-11 px-3 font-bp-sans text-sm underline">
              Close
            </Dialog.Close>
          </div>
          <div className="mt-4">
            <RailNav onNavigate={() => setOpen(false)} />
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
