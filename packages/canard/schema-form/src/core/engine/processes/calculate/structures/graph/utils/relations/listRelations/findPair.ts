/**
 * Look up a pair of root declarations.
 * @param pairs - The pairs, by left and right index.
 * @param left - The lower index.
 * @param right - The higher one.
 * @returns The pair, or undefined where the two simply stand in their order.
 */
export function findPair<Pair extends { readonly left: number; readonly right: number }>(
  pairs: readonly Pair[],
  left: number,
  right: number,
): Pair | undefined {
  let low = 0;
  let high = pairs.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const pair = pairs[middle];
    const order = pair.left - left || pair.right - right;
    if (!order) return pair;
    if (order < 0) low = middle + 1;
    else high = middle - 1;
  }
  return undefined;
}
