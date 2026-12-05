/**
 * Resolve one publication position through ordered disjoint intervals.
 * @param intervals - Gaps published in predecessor order
 * @param position - Exact live publication ordinal
 * @returns The interval containing the position, or absence between intervals.
 */
export function readPublicationInterval<Interval extends { readonly from: number; readonly until: number }>(
  intervals: readonly Interval[],
  position: number,
): Interval | undefined {
  let start = 0;
  let end = intervals.length;
  while (start < end) {
    const middle = (start + end) >>> 1;
    if (intervals[middle].until <= position) start = middle + 1;
    else end = middle;
  }
  const interval = intervals[start];
  return interval && position >= interval.from ? interval : undefined;
}
