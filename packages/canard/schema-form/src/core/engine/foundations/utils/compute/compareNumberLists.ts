/**
 * Compare two lists of numbers lexicographically, a prefix first.
 * @param left - A list of integers, such as rank or position steps; `NaN` is not supported.
 * @param right - Another list of integers.
 * @returns Negative when `left` comes first, positive when `right` does, 0 for equal lists. Allocates nothing.
 */
export function compareNumberLists(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < left.length && index < right.length; index++) if (left[index] !== right[index]) return left[index] - right[index];
  return left.length - right.length;
}
