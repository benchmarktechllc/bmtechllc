import type { Agent } from "../../core/content/schema";

export interface Command {
  id: string;
  label: string;
  /** Root-relative href without the base path. */
  href: string;
  group: "Navigate" | "Agents";
}

interface KeyEventLike {
  key: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

/** Cmd+K on macOS, Ctrl+K elsewhere; other modifiers must not be held. */
export function isPaletteShortcut(e: KeyEventLike, mac: boolean): boolean {
  if (e.key.toLowerCase() !== "k" || e.altKey || e.shiftKey) return false;
  return mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}

export function detectMac(userAgent: string | undefined): boolean {
  return /Macintosh|Mac OS X/.test(userAgent ?? "");
}

export function buildCommands(
  nav: readonly { href: string; label: string }[],
  agents: readonly Agent[],
): Command[] {
  return [
    ...nav.map((n) => ({
      id: `nav:${n.href}`,
      label: `Go to ${n.label}`,
      href: n.href,
      group: "Navigate" as const,
    })),
    ...agents.map((a) => ({
      id: `agent:${a.slug}`,
      label: a.name,
      href: `/control-room/agents/${a.slug}`,
      group: "Agents" as const,
    })),
  ];
}

/** Every whitespace-separated term must appear in the label (case-insensitive, plain text); order is kept. */
export function filterCommands(commands: readonly Command[], query: string): Command[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return [...commands];
  return commands.filter((c) => {
    const label = c.label.toLowerCase();
    return terms.every((t) => label.includes(t));
  });
}
