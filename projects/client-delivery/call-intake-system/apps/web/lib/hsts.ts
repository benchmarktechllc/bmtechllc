/**
 * HSTS only for requests that arrived over https: the tunnel's forwarded
 * protocol, or an https URL. Never on plain http://localhost. No
 * `includeSubDomains`: the quick-tunnel host is a shared domain.
 */
export const HSTS_VALUE = "max-age=31536000";

export function hstsHeader(input: { url: string; forwardedProto: string | null }): string | null {
  const proto = input.forwardedProto?.split(",")[0]?.trim().toLowerCase();
  if (proto === "https") return HSTS_VALUE;
  if (proto === "http") return null;
  return new URL(input.url).protocol === "https:" ? HSTS_VALUE : null;
}
