import { describe, expect, it } from "vitest";
import { pipelineIndexForKey } from "../../src/concepts/control-room/protocol/pipeline";

describe("pipelineIndexForKey(key, current, count)", () => {
  const cases: [string, number, number, number | null][] = [
    ["ArrowRight", 0, 5, 1],
    ["ArrowRight", 3, 5, 4],
    ["ArrowRight", 4, 5, 0],
    ["ArrowLeft", 2, 5, 1],
    ["ArrowLeft", 0, 5, 4],
    ["Home", 3, 5, 0],
    ["End", 1, 5, 4],
    ["Home", 0, 5, 0],
    ["End", 4, 5, 4],
    ["ArrowRight", 0, 1, 0],
    ["ArrowLeft", 0, 1, 0],
    ["ArrowDown", 2, 5, null],
    ["ArrowUp", 2, 5, null],
    ["Enter", 2, 5, null],
    [" ", 2, 5, null],
    ["Tab", 2, 5, null],
    ["a", 2, 5, null],
    ["ArrowRight", 0, 0, null],
    ["End", 0, 0, null],
  ];
  for (const [key, cur, n, want] of cases)
    it(`${JSON.stringify(key)} at ${cur}/${n} -> ${want}`, () => {
      expect(pipelineIndexForKey(key, cur, n)).toBe(want);
    });
});
