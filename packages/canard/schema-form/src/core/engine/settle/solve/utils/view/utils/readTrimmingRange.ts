/**
 * Read only the positional suffix that changed its publication visibility.
 * @param before - Exclusive end in the selected predecessor
 * @param after - Exclusive end in the current published array
 * @returns The half-open range separating the two ends, if it is nonempty.
 */
export function readTrimmingRange(before: number | undefined, after: number | undefined) {
  const prior = before ?? 0;
  const current = after ?? 0;
  return prior === current ? undefined : {
    first: Math.min(prior, current), until: Math.max(prior, current),
  };
}
