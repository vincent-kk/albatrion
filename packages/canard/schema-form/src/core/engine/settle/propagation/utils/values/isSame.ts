/**
 * Tell whether two leaf values are the same (MODEL How a write is judged): `===`, so the signs of zero are one
 * value, and NaN is the same as NaN.
 * @param a - A leaf value.
 * @param b - The leaf value to compare with.
 */
export function isSame(a: unknown, b: unknown): boolean {
  return a === b || (a !== a && b !== b);
}
