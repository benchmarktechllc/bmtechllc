import type { CSSProperties, ReactNode } from "react";
import { placeholderById } from "../content/placeholders";

export const showPlaceholders = (): boolean => import.meta.env.VITE_SHOW_PLACEHOLDERS !== "0";

const wrap: CSSProperties = { outline: "1px dashed currentColor", outlineOffset: "2px" };
const tag: CSSProperties = { marginInlineStart: "0.4em", fontSize: "0.75em", opacity: 0.8 };

/**
 * <Placeholder id="PH-12">named person, within 1 business day</Placeholder>
 * Renders [data-placeholder="PH-12"] with a visible "Placeholder" tag while VITE_SHOW_PLACEHOLDERS is not "0".
 * With no children it renders the item's default text from placeholders.ts.
 */
export function Placeholder({ id, children }: { id: string; children?: ReactNode }) {
  const item = placeholderById(id);
  const content = children ?? item?.text ?? id;
  const show = showPlaceholders();
  return (
    <span data-placeholder={id} className="bmt-placeholder" style={show ? wrap : undefined}>
      {content}
      {show ? <span className="bmt-placeholder-tag" style={tag}>Placeholder</span> : null}
    </span>
  );
}

/** Marks illustrative content (industry time sinks, ROI presets): [data-example] with a visible "Example" tag. */
export function Example({ children, label = "Example" }: { children?: ReactNode; label?: string }) {
  return (
    <span data-example className="bmt-example">
      {children}
      <span className="bmt-example-tag" style={tag}>{label}</span>
    </span>
  );
}
