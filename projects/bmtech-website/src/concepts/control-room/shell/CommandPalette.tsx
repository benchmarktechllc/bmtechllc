"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { usePathname, useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { agents } from "../../../content/agents";
import { controlRoomNav } from "../nav";
import {
  buildCommands,
  detectMac,
  filterCommands,
  isPaletteShortcut,
  type Command,
} from "../palette";

const commands = buildCommands(controlRoomNav, agents);
const GROUPS: Command["group"][] = ["Navigate", "Agents"];

const subscribeNever = () => () => {};
const trim = (p: string) => p.replace(/\/+$/, "") || "/";

export function CommandPalette() {
  const router = useRouter();
  const pathname = usePathname();
  const base = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const focusMain = useRef(false);
  // Server and first client render say "Ctrl K"; the Mac label appears after hydration.
  const mac = useSyncExternalStore(
    subscribeNever,
    () => detectMac(navigator.userAgent),
    () => false,
  );

  const results = useMemo(() => filterCommands(commands, query), [query]);
  const current = results.length === 0 ? -1 : Math.min(active, results.length - 1);
  const optionId = (c: Command) => `${base}-opt-${c.id}`;
  const activeId = current >= 0 ? optionId(results[current]!) : undefined;

  const changeOpen = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      setQuery("");
      setActive(0);
    }
  }, []);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (!isPaletteShortcut(e, mac)) return;
      e.preventDefault();
      changeOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mac, changeOpen]);

  // The shell (and #main) persists across navigations; focus it once the new page is in.
  useEffect(() => {
    if (!focusMain.current) return;
    focusMain.current = false;
    document.getElementById("main")?.focus();
  }, [pathname]);

  useEffect(() => {
    if (!open || !activeId) return;
    document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeId]);

  function choose(cmd: Command) {
    focusMain.current = trim(cmd.href) !== trim(pathname ?? "");
    setOpen(false);
    router.push(cmd.href);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    const n = results.length;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (n > 0) setActive((current + 1) % n);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (n > 0) setActive((current - 1 + n) % n);
    } else if (e.key === "Home") {
      e.preventDefault();
      if (n > 0) setActive(0);
    } else if (e.key === "End") {
      e.preventDefault();
      if (n > 0) setActive(n - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (current >= 0) choose(results[current]!);
    }
  }

  const shortcut = mac ? "⌘K" : "Ctrl K";
  const listId = `${base}-list`;

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Trigger
        ref={(el) => {
          // Portal into the concept wrapper so the Control Room tokens and fonts apply.
          if (el) setContainer(el.closest<HTMLElement>('[data-concept="control-room"]'));
        }}
        aria-label={`Open command palette ${shortcut}`}
        className="inline-flex min-h-11 items-center rounded-cr border border-cr-line-strong px-3 font-cr-mono text-sm text-cr-ink hover:border-cr-accent"
      >
        {shortcut}
      </Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/70" />
        <Dialog.Content
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            inputRef.current?.focus();
          }}
          onCloseAutoFocus={(e) => {
            if (!focusMain.current) return;
            e.preventDefault();
            document.getElementById("main")?.focus();
          }}
          className="fixed top-[8dvh] left-1/2 z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 rounded-cr border border-cr-line-strong bg-cr-surface-raised text-cr-ink shadow-2xl motion-safe:transition-opacity motion-safe:duration-(--cr-duration) motion-safe:ease-cr motion-safe:starting:opacity-0"
        >
          <Dialog.Title className="sr-only">Command palette</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-cr-line p-2">
            <input
              ref={inputRef}
              type="text"
              role="combobox"
              aria-label="Search commands"
              aria-expanded={results.length > 0}
              aria-controls={listId}
              aria-activedescendant={activeId}
              aria-autocomplete="list"
              autoComplete="off"
              spellCheck={false}
              placeholder="Type a command or agent name"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              className="min-h-11 min-w-0 flex-1 rounded-cr bg-cr-bg px-3 font-cr-mono text-sm text-cr-ink placeholder:text-cr-ink-muted"
            />
            <Dialog.Close className="min-h-11 rounded-cr px-3 font-cr-mono text-sm underline">
              Close
            </Dialog.Close>
          </div>
          <div
            id={listId}
            role="listbox"
            aria-label="Commands"
            className="max-h-[60dvh] overflow-y-auto p-2"
          >
            {GROUPS.map((group) => {
              const items = results.filter((c) => c.group === group);
              if (items.length === 0) return null;
              const headingId = `${base}-group-${group}`;
              return (
                <div key={group} role="group" aria-labelledby={headingId}>
                  <div
                    id={headingId}
                    role="presentation"
                    className="px-3 pt-2 pb-1 font-cr-mono text-xs tracking-wider text-cr-ink-muted"
                  >
                    {group}
                  </div>
                  {items.map((c) => {
                    const selected = results[current] === c;
                    return (
                      <div
                        key={c.id}
                        id={optionId(c)}
                        role="option"
                        aria-selected={selected}
                        onClick={() => choose(c)}
                        onPointerMove={() => setActive(results.indexOf(c))}
                        className={`flex min-h-11 cursor-pointer items-center rounded-cr px-3 text-sm ${
                          selected ? "bg-cr-accent text-cr-accent-ink" : "text-cr-ink"
                        }`}
                      >
                        {c.label}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
          {results.length === 0 ? (
            <p className="p-4 text-sm text-cr-ink-muted">No commands match your search.</p>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
