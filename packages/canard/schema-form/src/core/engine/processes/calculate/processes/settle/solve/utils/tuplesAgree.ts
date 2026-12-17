import { isDeepSame } from '../../../../structures/state/utils/values/isDeepSame';

/**
 * Tells whether two tuples of consumed facts agree (MODEL 202, 220, 222, 224), the one agreement for every kind of
 * occurrence: element-wise equal content (containers by keys, leaves by `same`).
 * @param left - Facts read now, in read order.
 * @param right - A kept key or a latest charged tuple.
 * @param same - The leaf agreement: `Object.is` for a decision's key (MODEL 220), `isSameValueZero` for a
 *   derived field's key (MODEL 202) and a loop charge (MODEL 224).
 * @returns True when both have the same length and every pair of elements is deeply equal.
 */
export function tuplesAgree(left: unknown[], right: unknown[], same: (left: unknown, right: unknown) => boolean): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) if (!isDeepSame(left[index], right[index], same)) return false;
  return true;
}
