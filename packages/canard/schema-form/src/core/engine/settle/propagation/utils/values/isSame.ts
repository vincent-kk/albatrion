/**
 * Tell whether two leaf values are the same (MODEL How a write is judged): `===`, so the signs of zero are one
 * value, and NaN is the same as NaN.
 * @param left - A leaf value.
 * @param right - The leaf value to compare with.
 */
export function isSame(left: unknown, right: unknown): boolean {
  return left === right || (left !== left && right !== right);
}
