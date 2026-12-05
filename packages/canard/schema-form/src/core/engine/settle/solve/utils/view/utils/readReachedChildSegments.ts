import type { ViewRunSegment } from '../ViewRunSegment';

/**
 * Partition prior sibling coordinates at reached child ordinals.
 * @param segments - Ordered compressed predecessor summaries
 * @param reached - Sorted ordinals directly edited in this grouping
 * @returns Visit and borrow segments covering the predecessor's child order.
 */
export function* readReachedChildSegments(
  segments: readonly ViewRunSegment[],
  reached: readonly number[],
): IterableIterator<ViewRunSegment> {
  let index = 0;
  for (const segment of segments) {
    const { first, until, preorder, live, preorderWidth, liveWidth } = segment;
    while (index < reached.length && reached[index] < first) index++;
    if (!segment.eligible) {
      yield segment;
      continue;
    }
    let start = first;
    while (index < reached.length && reached[index] < until) {
      const changed = reached[index++];
      if (start < changed) yield {
        ...segment, first: start, until: changed,
        preorder: preorder + (start - first) * preorderWidth,
        live: live + (start - first) * liveWidth,
      };
      yield {
        ...segment, first: changed, until: changed + 1, eligible: false,
        preorder: preorder + (changed - first) * preorderWidth,
        live: live + (changed - first) * liveWidth,
      };
      start = changed + 1;
    }
    if (start < until) yield {
      ...segment, first: start,
      preorder: preorder + (start - first) * preorderWidth,
      live: live + (start - first) * liveWidth,
    };
  }
}
