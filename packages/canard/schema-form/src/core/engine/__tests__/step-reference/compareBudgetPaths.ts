/** One typed path through data, with numeric positions and string property names. */
export type BudgetPath = readonly (number | string)[];

/**
 * Order paths in preorder, comparing positions by number and property names by code unit.
 * @param left - First data path.
 * @param right - Second data path.
 * @returns Negative if left precedes right, positive if it follows, zero for equal paths.
 */
export function compareBudgetPaths(
  left: BudgetPath,
  right: BudgetPath,
): number {
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const leftSegment = left[index];
    const rightSegment = right[index];
    if (leftSegment === rightSegment) continue;
    if (typeof leftSegment === 'number') return typeof rightSegment === 'number' ? leftSegment - rightSegment : -1;
    if (typeof rightSegment === 'number') return 1;
    return leftSegment < rightSegment ? -1 : 1;
  }
  return left.length - right.length;
}
