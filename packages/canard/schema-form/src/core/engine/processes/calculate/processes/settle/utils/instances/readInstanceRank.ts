/**
 * Place a decision after every decision of a shallower instance.
 * @param rank - The order within the template, or -1 for an occurrence that decides nothing.
 * @param depth - Actual depth of this instance root.
 * @param stride - One more than the largest template size in this form.
 * @returns The rank in the decision heap, or -1.
 */
export function readInstanceRank(
  rank: number,
  depth: number,
  stride: number,
): number {
  return rank < 0 ? -1 : depth * stride + rank;
}
