/**
 * Find a position in a live order: the first ordinal at or after `from` at which `isBefore` turns
 * false. The order is rank order, so a predicate that compares an ordinal's rank with a fixed rank
 * is monotone over it. The step doubles from `from` and then halves, so the comparisons grow with
 * the logarithm of the distance to the position, not of the order.
 * @param from - An ordinal no later than the position: every ordinal before it is before
 * @param count - Number of positions in the order
 * @param isBefore - Whether the lifetime at an ordinal lies before the sought position
 * @returns The first ordinal not before it, or `count`
 */
export function locateLiveRank(
  from: number,
  count: number,
  isBefore: (ordinal: number) => boolean,
): number {
  let before = from - 1;
  let step = 1;
  let after = from;
  while (after < count && isBefore(after)) {
    before = after;
    after = from + step;
    step *= 2;
  }
  if (after > count) after = count;
  while (before + 1 < after) {
    const middle = (before + after) >>> 1;
    if (isBefore(middle)) before = middle;
    else after = middle;
  }
  return after;
}
