import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isPlainValueObject } from '../../../../settle/utils/readings/isPlainValueObject';

/**
 * Count the work of the content comparison of two values, by the traversal of `sameModelValue`
 * without key order: each array element and own key of a visited pair is queued before any of
 * them is compared, and a step takes one pair from the pending list.
 * @param left - First value
 * @param right - Second value
 * @returns The pairs visited (steps), the pairs queued, and the verdict the traversal reaches, so
 * a caller can check the verdict against the product's and fail when the two traversals drift apart
 */
export function countModelValueSteps(
  left: unknown,
  right: unknown,
): { steps: number; queued: number; same: boolean } {
  const pending: [unknown, unknown][] = [[left, right]];
  let steps = 0;
  const result = (same: boolean) => ({ steps, queued: pending.length - 1, same });
  for (const [before, after] of pending) {
    steps++;
    if (before === after || (Number.isNaN(before) && Number.isNaN(after))) continue;
    if (isArray(before) && isArray(after)) {
      if (before.length !== after.length) return result(false);
      for (let index = 0; index < before.length; index++) {
        if (hasOwnProperty(before, index) !== hasOwnProperty(after, index)) return result(false);
        pending.push([before[index], after[index]]);
      }
    } else if (isPlainValueObject(before) && isPlainValueObject(after)) {
      const keys = Reflect.ownKeys(before);
      if (keys.length !== Reflect.ownKeys(after).length) return result(false);
      for (const key of keys) {
        if (!hasOwnProperty(after, key)) return result(false);
        pending.push([Reflect.get(before, key), Reflect.get(after, key)]);
      }
    } else return result(false);
  }
  return result(true);
}
