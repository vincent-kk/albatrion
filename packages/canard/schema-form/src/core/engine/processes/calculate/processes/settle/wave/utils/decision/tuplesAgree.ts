import { isDeepSame } from '../../../../../structures/state/utils/values/isDeepSame';

/**
 * Tell whether two tuples of consumed facts agree: element-wise equal content (containers by keys, leaves by `same`).
 * @param left - Facts read now, in read order.
 * @param right - The facts of the last observation.
 * @param same - The agreement of two leaves.
 * @returns True when both have the same length and every pair of elements is deeply equal.
 */
export function tuplesAgree(
  left: unknown[],
  right: unknown[],
  same: (left: unknown, right: unknown) => boolean,
): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++)
    if (!isDeepSame(left[index], right[index], same)) return false;
  return true;
}
