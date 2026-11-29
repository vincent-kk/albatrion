import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Compare reference values under §2, treating NaN as a stable value.
 * @param left - First value, possibly absent.
 * @param right - Second value, possibly absent.
 * @returns Whether both have the same structural value.
 */
export function same(left: Value, right: Value): boolean {
  if (left === right || (Number.isNaN(left) && Number.isNaN(right)))
    return true;
  if (Array.isArray(left) && Array.isArray(right))
    return (
      left.length === right.length &&
      Array.from(left).every((value, index) => same(value, right[index]))
    );
  if (!isRecord(left) || !isRecord(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => hasOwnProperty(right, key) && same(left[key], right[key]),
    )
  );
}
