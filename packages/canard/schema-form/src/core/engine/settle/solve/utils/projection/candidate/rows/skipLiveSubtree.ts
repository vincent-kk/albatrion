import { locateLiveRank } from './locateLiveRank';

/**
 * Skip the subtree of the lifetime at an ordinal of a live order. Descendants follow their ancestor
 * contiguously in rank order, so the end is the first later ordinal outside it, found from the root
 * on with comparisons that grow with the logarithm of the subtree.
 * @param ordinal - Position of the subtree's root
 * @param count - Number of positions in the order
 * @param isInside - Whether the lifetime at a later ordinal lies below the root
 * @returns The first ordinal after the subtree, or `count`
 */
export function skipLiveSubtree(
  ordinal: number,
  count: number,
  isInside: (ordinal: number) => boolean,
): number {
  return locateLiveRank(ordinal + 1, count, isInside);
}
