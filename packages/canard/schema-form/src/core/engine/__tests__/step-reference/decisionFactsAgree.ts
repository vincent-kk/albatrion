import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isRecord } from './isRecord';
import type { Value } from './types';

/**
 * Decide whether a fact a decision consumed agrees with the fact it reads now (MODEL.md, the agreement
 * of a decision): primitives agree by `Object.is`, so `-0` and `+0` differ and `NaN` agrees with `NaN`.
 * The reference rebuilds its values and has no object identity to compare, so arrays and plain records
 * agree when their lengths, own keys, holes and members agree, as in `same`.
 * @param left - Fact held with the decision's result, possibly absent.
 * @param right - Fact read now, possibly absent.
 * @returns Whether the held result may be used for the fact read now.
 */
export function decisionFactsAgree(left: Value, right: Value): boolean {
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    if (left.length !== right.length) return false;
    for (let index = 0; index < left.length; index++) {
      const hasLeft = hasOwnProperty(left, index);
      if (hasLeft !== hasOwnProperty(right, index)) return false;
      if (hasLeft && !decisionFactsAgree(left[index], right[index]))
        return false;
    }
    return true;
  }
  if (!isRecord(left) || !isRecord(right)) return false;
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every(
      (key) =>
        hasOwnProperty(right, key) && decisionFactsAgree(left[key], right[key]),
    )
  );
}
