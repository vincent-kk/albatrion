/**
 * Walk order written from MODEL.md "Order" (line 80), borrowing nothing from the engine: rank
 * vectors compared level by level, a prefix first. A field's reading rank already carries the
 * item position at each array level (its declared child count plus the position).
 * @param left - First vector
 * @param right - Second vector
 * @returns Negative, zero or positive as left comes before, ties with, or follows right
 */
export function compareWalkPosition(
  left: readonly number[],
  right: readonly number[],
): number {
  for (let index = 0; index < left.length && index < right.length; index++)
    if (left[index] !== right[index])
      return left[index] < right[index] ? -1 : 1;
  return left.length === right.length ? 0 : left.length < right.length ? -1 : 1;
}

/**
 * Compare keys made of several vectors in turn, each by `compareWalkPosition`.
 * @param left - First key
 * @param right - Second key of the same shape
 * @returns The first nonzero comparison, or zero
 */
export function compareKeys(
  left: readonly (readonly number[])[],
  right: readonly (readonly number[])[],
): number {
  for (let index = 0; index < left.length && index < right.length; index++) {
    const order = compareWalkPosition(left[index], right[index]);
    if (order !== 0) return order;
  }
  return 0;
}
