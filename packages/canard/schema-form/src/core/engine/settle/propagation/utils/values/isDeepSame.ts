import { hasOwnProperty, isSameValueZero } from '@winglet/common-utils/lib';

import { isContainer } from './isContainer';

/**
 * Tell whether two values are structurally equal (MODEL 63; the product's sameModelValue.ts:22-41): arrays and plain
 * objects by their keys, an array never equal to an object, and any other object (a Date, a URLSearchParams) an opaque
 * leaf compared by identity; leaves by `same`. A key counts only when both hold it as their own (product
 * sameModelValue.ts:38), so an own key named after an inherited member is not matched by that member.
 * @param left - A value.
 * @param right - The value to compare with.
 * @param isSame - The leaf comparison: `isSameValueZero` for a write's equality (the default), `Object.is` for staleness.
 * @returns True when the two are structurally equal.
 */
export function isDeepSame(
  left: unknown,
  right: unknown,
  isSame: (left: unknown, right: unknown) => boolean = isSameValueZero,
): boolean {
  if (isSame(left, right)) return true;
  if (
    left === null ||
    right === null ||
    typeof left !== 'object' ||
    typeof right !== 'object'
  )
    return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  if (!isContainer(left) || !isContainer(right)) return false;
  const ka = Object.keys(left);
  if (ka.length !== Object.keys(right).length) return false;
  for (const key of ka)
    if (
      !hasOwnProperty(right, key) ||
      !isDeepSame(left[key], right[key], isSame)
    )
      return false;
  return true;
}
