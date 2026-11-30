import { readFileSync } from "node:fs";

/** Read the pixel size of a WebP file from its header (VP8, VP8L or VP8X); no image dependency. */
export function webpSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  if (
    b.length < 30 ||
    b.toString("latin1", 0, 4) !== "RIFF" ||
    b.toString("latin1", 8, 12) !== "WEBP"
  ) {
    throw new Error(`Not a WebP file: ${file}`);
  }
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8 ") {
    return {
      width: b.readUInt16LE(26) & 0x3fff,
      height: b.readUInt16LE(28) & 0x3fff,
    };
  }
  if (kind === "VP8L") {
    const b0 = b[21];
    const b1 = b[22];
    const b2 = b[23];
    const b3 = b[24];
    return {
      width: 1 + (b0 | ((b1 & 0x3f) << 8)),
      height: 1 + ((b1 >> 6) | (b2 << 2) | ((b3 & 0x0f) << 10)),
    };
  }
  if (kind === "VP8X") {
    return {
      width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)),
      height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)),
    };
  }
  throw new Error(`Unknown WebP chunk ${kind}: ${file}`);
}
