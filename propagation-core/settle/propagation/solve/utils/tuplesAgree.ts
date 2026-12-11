import { isDeepSame } from '../../utils/values/isDeepSame';

/**
 * Tells whether two tuples of consumed facts agree (MODEL 202, 220, 222, 224), the one agreement for every kind of
 * occurrence: element-wise equal content (containers by keys, leaves by `same`).
 * @param a - Facts read now, in read order.
 * @param b - A kept key or a latest charged tuple.
 * @returns True when both have the same length and every pair of elements is deeply equal.
 */
export function tuplesAgree(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!isDeepSame(a[i], b[i])) return false;
  return true;
}
