/**
 * Compare current layout keys in preorder (MODEL 289).
 * @param left - One occurrence's layout key.
 * @param right - Another occurrence's layout key.
 * @returns Negative when the first occurrence precedes the second.
 */
export function compareLayoutKeys(left: readonly number[], right: readonly number[]): number {
  for (let leftIndex = 0; leftIndex < left.length && leftIndex < right.length; leftIndex++) if (left[leftIndex] !== right[leftIndex]) return left[leftIndex] - right[leftIndex];
  return left.length - right.length;
}
