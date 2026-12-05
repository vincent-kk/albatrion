import type { ViewRunSegment } from '../ViewRunSegment';

/**
 * Find reached direct children through predecessor publication positions.
 * @param segments - Compressed witnesses for the owning branch
 * @param invalidations - Sorted exact coordinates of edited reading facts
 * @returns Child ordinals whose subtree contains an edited coordinate.
 */
export function* readInvalidatedChildren(
  segments: readonly ViewRunSegment[],
  invalidations: readonly number[],
): IterableIterator<number> {
  for (const segment of segments) {
    if (!segment.eligible || !segment.liveWidth) continue;
    const end = segment.live + (segment.until - segment.first) * segment.liveWidth;
    let start = 0;
    let until = invalidations.length;
    while (start < until) {
      const middle = (start + until) >>> 1;
      if (invalidations[middle] < segment.live) start = middle + 1;
      else until = middle;
    }
    while (start < invalidations.length && invalidations[start] < end) {
      const offset = Math.floor((invalidations[start++] - segment.live) / segment.liveWidth);
      yield segment.first + offset;
    }
  }
}
