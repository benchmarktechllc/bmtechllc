/** Pure decision used by the network guard in fixtures.ts (unit-tested in tests/unit/guard.test.ts). */
export function isAllowedRequest(url: string, baseOrigin: string): boolean {
  if (url.startsWith("data:") || url.startsWith("blob:")) return true;
  try {
    return new URL(url).origin === baseOrigin;
  } catch {
    return false;
  }
}
