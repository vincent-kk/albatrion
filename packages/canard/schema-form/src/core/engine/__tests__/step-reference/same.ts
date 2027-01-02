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
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
    for (let index = 0; index < left.length; index++) {
      const hasLeft = hasOwnProperty(left, index);
      if (hasLeft !== hasOwnProperty(right, index)) return false;
      if (hasLeft && !same(left[index], right[index])) return false;
    }
    return true;
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) => hasOwnProperty(right, key) && same(left[key], right[key]),
    )
  );
}
