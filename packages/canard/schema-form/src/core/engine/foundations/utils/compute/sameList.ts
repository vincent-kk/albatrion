/**
 * Compare two lists entry by entry.
 * @param left - A list
 * @param right - A list
 * @returns Whether both hold the same entries in the same order
 */
export function sameList(left: readonly unknown[], right: readonly unknown[]): boolean {
  return left.length === right.length && left.every((entry, index) => entry === right[index]);
}
