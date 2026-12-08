/**
 * Roving-tabindex key handling for the pipeline tabs. Returns the index to activate, or null when
 * the key is not handled. Arrows wrap; Home and End jump to the ends.
 */
export function pipelineIndexForKey(key: string, current: number, count: number): number | null {
  if (count <= 0) return null;
  switch (key) {
    case "ArrowRight":
      return (current + 1) % count;
    case "ArrowLeft":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}
