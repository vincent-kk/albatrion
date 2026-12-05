/**
 * Compare rank or array-position vectors lexicographically, with a prefix first.
 * @param left - Authored rank or concrete position.
 * @param right - Vector in the same ordering domain.
 * @returns Negative when left comes first, positive when right does, or zero.
 */
export function comparePosition(
  left: readonly number[],
  right: readonly number[],
): number {
  const length = Math.min(left.length, right.length);
  for (let index = 0; index < length; index++)
    if (left[index] !== right[index]) return left[index] - right[index];
  return left.length - right.length;
}
