import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isContainer } from './isContainer';
import { isSame } from './isSame';

/**
 * Tell whether two values are structurally equal (MODEL 63; the product's sameModelValue.ts:22-41): arrays and plain
 * objects by their keys, an array never equal to an object, and any other object (a Date, a URLSearchParams) an opaque
 * leaf compared by identity; leaves by `same`. A key counts only when both hold it as their own (product
 * sameModelValue.ts:38), so an own key named after an inherited member is not matched by that member.
 * @param a - A value.
 * @param b - The value to compare with.
 * @param same - The leaf comparison: `isSame` for a write's equality (the default), `isSameFact` for staleness.
 * @returns True when the two are structurally equal.
 */
export function isDeepSame(a: unknown, b: unknown, same: (a: unknown, b: unknown) => boolean = isSame): boolean {
  if (same(a, b)) return true;
  if (
    a === null ||
    b === null ||
    typeof a !== 'object' ||
    typeof b !== 'object'
  )
    return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (!isContainer(a) || !isContainer(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka)
    if (!hasOwnProperty(b, k) || !isDeepSame(a[k], b[k], same))
      return false;
  return true;
}
