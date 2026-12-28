/**
 * Place a decision after every decision of a shallower instance.
 * @param rank - Nonnegative local order within the template.
 * @param depth - Actual depth of this instance root.
 * @param stride - One more than the largest template size in this form.
 * @returns The rank in the decision heap.
 */
export function readInstanceRank(rank: number, depth: number, stride: number): number {
  return depth * stride + rank;
}
