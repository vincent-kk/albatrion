/**
 * Order occurrences of the same declaration by their array positions.
 * @param left - First occurrence's array indices, outermost first.
 * @param right - Second occurrence's array indices, outermost first.
 * @returns Lexicographic numeric comparison.
 */
export function comparePosition(left: number[], right: number[]): number {
  for (let index = 0; index < Math.min(left.length, right.length); index++) {
    const difference = left[index] - right[index];
    if (difference !== 0) return difference;
  }
  return left.length - right.length;
}
