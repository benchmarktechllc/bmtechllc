const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const encoder = new TextEncoder();

/** FNV-1a 32-bit hash over the UTF-8 bytes of `input`, as an unsigned integer. */
export function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (const byte of encoder.encode(input)) {
    h ^= byte;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/** The low `len * 5` bits of `n` as Crockford base32, zero-padded (default 6 chars). */
export function crockford(n: number, len = 6): string {
  let h = n >>> 0;
  let body = "";
  for (let i = 0; i < len; i++) {
    body = CROCKFORD.charAt(h & 31) + body;
    h >>>= 5;
  }
  return body;
}
