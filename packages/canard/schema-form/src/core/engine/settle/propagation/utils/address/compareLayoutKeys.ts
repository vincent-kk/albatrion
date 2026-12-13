/**
 * Compare current layout keys in preorder (MODEL 289).
 * @param left - One occurrence's layout key.
 * @param right - Another occurrence's layout key.
 * @returns Negative when the first occurrence precedes the second.
 */
export function compareLayoutKeys(left: readonly number[], right: readonly number[]): number {
  for (let i = 0; i < left.length && i < right.length; i++) if (left[i] !== right[i]) return left[i] - right[i];
  return left.length - right.length;
}
