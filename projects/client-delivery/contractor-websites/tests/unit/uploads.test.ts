import { describe, expect, it } from "vitest";

// Imported lazily so a missing module fails only its own tests.
const loadLib = () => import("@/lib/uploads");

const MB10 = 10 * 1024 * 1024;

const photo = (
  name: string,
  over: Partial<{ size: number; type: string }> = {},
) => ({ name, size: 2048, type: "image/jpeg", ...over });

const names = (list: { name: string }[]) => list.map((f) => f.name);

describe("upload constants", () => {
  it("allows 5 photos of up to 10 MB", async () => {
    const lib = await loadLib();
    expect(lib.MAX_PHOTOS).toBe(5);
    expect(lib.MAX_PHOTO_BYTES).toBe(10485760);
  });

  it("accepts JPEG, PNG and WebP, and PHOTO_ACCEPT lists the same three", async () => {
    const lib = await loadLib();
    expect([...lib.PHOTO_TYPES].sort()).toEqual([
      "image/jpeg",
      "image/png",
      "image/webp",
    ]);
    expect(lib.PHOTO_ACCEPT).toBe("image/jpeg,image/png,image/webp");
  });
});

describe("validatePhotoFiles", () => {
  it("accepts JPEG, PNG and WebP in input order", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles(
      [],
      [
        photo("a.jpg"),
        photo("b.png", { type: "image/png" }),
        photo("c.webp", { type: "image/webp" }),
      ],
    );
    expect(names(r.accepted)).toEqual(["a.jpg", "b.png", "c.webp"]);
    expect(r.rejected).toEqual([]);
  });

  it("rejects other types with the type message", async () => {
    const { validatePhotoFiles } = await loadLib();
    for (const type of ["text/plain", "application/pdf", "image/gif", ""]) {
      const r = validatePhotoFiles([], [photo("notes.txt", { type })]);
      expect(r.accepted, type).toEqual([]);
      expect(r.rejected, type).toEqual([
        {
          name: "notes.txt",
          reason: "type",
          message: "notes.txt is not a JPEG, PNG or WebP image",
        },
      ]);
    }
  });

  it("accepts exactly 10 MB and rejects 10 MB plus one byte", async () => {
    const { validatePhotoFiles } = await loadLib();
    const ok = validatePhotoFiles([], [photo("edge.jpg", { size: MB10 })]);
    expect(names(ok.accepted)).toEqual(["edge.jpg"]);
    const big = validatePhotoFiles([], [photo("big.jpg", { size: MB10 + 1 })]);
    expect(big.accepted).toEqual([]);
    expect(big.rejected).toEqual([
      {
        name: "big.jpg",
        reason: "size",
        message: "big.jpg is larger than 10 MB",
      },
    ]);
  });

  it("rejects an empty file with the empty message", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles([], [photo("blank.jpg", { size: 0 })]);
    expect(r.accepted).toEqual([]);
    expect(r.rejected).toEqual([
      { name: "blank.jpg", reason: "empty", message: "blank.jpg is empty" },
    ]);
  });

  it("allows 5 photos in total and rejects the rest with the count message", async () => {
    const { validatePhotoFiles } = await loadLib();
    const incoming = Array.from({ length: 6 }, (_, i) =>
      photo(`p${i + 1}.jpg`),
    );
    const r = validatePhotoFiles([], incoming);
    expect(names(r.accepted)).toEqual([
      "p1.jpg",
      "p2.jpg",
      "p3.jpg",
      "p4.jpg",
      "p5.jpg",
    ]);
    expect(r.rejected).toEqual([
      {
        name: "p6.jpg",
        reason: "count",
        message: "Only 5 photos can be attached; p6.jpg was not added",
      },
    ]);
  });

  it("counts photos already attached against the limit", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = [
      photo("e1.jpg"),
      photo("e2.jpg"),
      photo("e3.jpg"),
      photo("e4.jpg"),
    ];
    const r = validatePhotoFiles(existing, [photo("n1.jpg"), photo("n2.jpg")]);
    expect(names(r.accepted)).toEqual(["n1.jpg"]);
    expect(r.rejected.map((x) => [x.name, x.reason])).toEqual([
      ["n2.jpg", "count"],
    ]);
  });

  it("rejects everything for count when 5 are already attached", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = Array.from({ length: 5 }, (_, i) => photo(`e${i}.jpg`));
    const r = validatePhotoFiles(existing, [photo("n1.jpg")]);
    expect(r.accepted).toEqual([]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["count"]);
  });

  it("silently skips a duplicate of an attached file (same name, size and type)", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles([photo("a.jpg")], [photo("a.jpg")]);
    expect(r.accepted).toEqual([]);
    expect(r.rejected).toEqual([]);
  });

  it("silently skips a duplicate within the same selection", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles(
      [],
      [photo("a.jpg"), photo("a.jpg"), photo("b.jpg")],
    );
    expect(names(r.accepted)).toEqual(["a.jpg", "b.jpg"]);
    expect(r.rejected).toEqual([]);
  });

  it("treats a different size or type with the same name as a new file", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles(
      [photo("a.jpg")],
      [photo("a.jpg", { size: 4096 }), photo("a.jpg", { type: "image/png" })],
    );
    expect(r.accepted).toHaveLength(2);
  });

  it("a duplicate does not use up a slot", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = Array.from({ length: 4 }, (_, i) => photo(`e${i}.jpg`));
    const r = validatePhotoFiles(existing, [photo("e0.jpg"), photo("n1.jpg")]);
    expect(names(r.accepted)).toEqual(["n1.jpg"]);
    expect(r.rejected).toEqual([]);
  });

  it("invalid files do not use up slots", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = Array.from({ length: 4 }, (_, i) => photo(`e${i}.jpg`));
    const r = validatePhotoFiles(existing, [
      photo("bad.txt", { type: "text/plain" }),
      photo("huge.jpg", { size: MB10 + 1 }),
      photo("blank.jpg", { size: 0 }),
      photo("good.jpg"),
    ]);
    expect(names(r.accepted)).toEqual(["good.jpg"]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["type", "size", "empty"]);
  });

  it("checks empty before type, and type before size", async () => {
    const { validatePhotoFiles } = await loadLib();
    const r = validatePhotoFiles(
      [],
      [
        photo("a.txt", { size: 0, type: "text/plain" }),
        photo("b.txt", { size: MB10 + 1, type: "text/plain" }),
      ],
    );
    expect(r.rejected.map((x) => x.reason)).toEqual(["empty", "type"]);
  });

  it("checks size before count", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = Array.from({ length: 5 }, (_, i) => photo(`e${i}.jpg`));
    const r = validatePhotoFiles(existing, [
      photo("huge.jpg", { size: MB10 + 1 }),
    ]);
    expect(r.rejected.map((x) => x.reason)).toEqual(["size"]);
  });

  it("does not mutate its arguments", async () => {
    const { validatePhotoFiles } = await loadLib();
    const existing = [photo("a.jpg")];
    const incoming = [photo("b.jpg"), photo("c.txt", { type: "text/plain" })];
    const before = JSON.stringify([existing, incoming]);
    validatePhotoFiles(existing, incoming);
    expect(JSON.stringify([existing, incoming])).toBe(before);
  });

  it("returns empty results for an empty selection", async () => {
    const { validatePhotoFiles } = await loadLib();
    expect(validatePhotoFiles([photo("a.jpg")], [])).toEqual({
      accepted: [],
      rejected: [],
    });
  });
});
