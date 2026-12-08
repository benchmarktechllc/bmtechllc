// Variant from the URL path: <BASE_URL><v>/... where v is a, b or c.
export type Variant = "a" | "b" | "c";
export const VARIANTS: Variant[] = ["a", "b", "c"];

export function baseUrl(): string {
  return import.meta.env.BASE_URL || "/";
}

export function variantFromPath(pathname: string): Variant | null {
  const base = baseUrl();
  const rest = pathname.startsWith(base) ? pathname.slice(base.length) : pathname.replace(/^\//, "");
  const seg = rest.split("/")[0];
  return seg === "a" || seg === "b" || seg === "c" ? seg : null;
}
