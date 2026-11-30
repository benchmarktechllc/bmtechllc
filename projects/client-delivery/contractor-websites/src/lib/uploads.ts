// Photo upload validation for the Marrow consult form. Files stay in the browser.
import type { PhotoMeta, PhotoRejection } from "./types";

export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const PHOTO_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];
export const PHOTO_ACCEPT = PHOTO_TYPES.join(",");

const key = (f: PhotoMeta) => `${f.name}\u0000${f.size}\u0000${f.type}`;

export function validatePhotoFiles<T extends PhotoMeta>(
  existing: readonly PhotoMeta[],
  incoming: readonly T[],
): { accepted: T[]; rejected: PhotoRejection[] } {
  const seen = new Set(existing.map(key));
  let count = existing.length;
  const accepted: T[] = [];
  const rejected: PhotoRejection[] = [];
  for (const f of incoming) {
    const k = key(f);
    if (seen.has(k)) continue;
    seen.add(k);
    const reject = (reason: PhotoRejection["reason"], message: string) =>
      rejected.push({ name: f.name, reason, message });
    if (f.size === 0) reject("empty", `${f.name} is empty`);
    else if (!PHOTO_TYPES.includes(f.type)) {
      reject("type", `${f.name} is not a JPEG, PNG or WebP image`);
    } else if (f.size > MAX_PHOTO_BYTES) {
      reject("size", `${f.name} is larger than 10 MB`);
    } else if (count >= MAX_PHOTOS) {
      reject(
        "count",
        `Only ${MAX_PHOTOS} photos can be attached; ${f.name} was not added`,
      );
    } else {
      accepted.push(f);
      count += 1;
    }
  }
  return { accepted, rejected };
}
