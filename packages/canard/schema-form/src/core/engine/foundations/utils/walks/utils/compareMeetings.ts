import type { Arrival } from '../types/walkGraph';

/**
 * Compare two ways of one rank by which one is met first when every way is written out: a declaration, what it refers to, its
 * pieces. So what a reference leads to brings its pieces before the ones beside the reference, but its fields after them.
 * @param left - A way.
 * @param right - Another way of the same rank.
 * @param isBeforePieces - Whether the pieces of the two are asked for, and not the two themselves.
 * @returns Negative when `left` is met first, positive when `right` is, 0 for one way.
 */
export function compareMeetings(
  { rank, hops: left }: Arrival<unknown>,
  { hops: right }: Arrival<unknown>,
  isBeforePieces: boolean,
): number {
  const level = left.findIndex((followed, index) => followed !== right[index]);
  if (level < 0) return 0;
  // The step after a level begins with 0 for a property and with the keyword for a piece.
  const leadsToPiece =
    level === left.length - 1 ? isBeforePieces : rank[2 * level] !== 0;
  return leadsToPiece ? right[level] - left[level] : left[level] - right[level];
}
