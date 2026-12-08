// Frozen for judge W from src/core/engine/settle/utils/readings/sameModelValue.ts at 544b08ba1.
import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isPlainValueObject } from './isPlainValueObject';

/**
 * Compare model values by content and opaque values by their identity.
 * @param left - Reading or raw input for the first endpoint
 * @param right - Reading or raw input for the second endpoint
 * @param compareKeyOrder - Whether the consumer also reads object key enumeration order
 * @returns Whether both values contain the same data
 */
export function sameModelValue(
  left: unknown,
  right: unknown,
  compareKeyOrder = false,
): boolean {
  const pending: [unknown, unknown][] = [[left, right]];
  for (const [before, after] of pending) {
    if (before === after || (Number.isNaN(before) && Number.isNaN(after)))
      continue;
    if (isArray(before) && isArray(after)) {
      if (before.length !== after.length) return false;
      for (let index = 0; index < before.length; index++) {
        if (hasOwnProperty(before, index) !== hasOwnProperty(after, index))
          return false;
        pending.push([before[index], after[index]]);
      }
    } else if (isPlainValueObject(before) && isPlainValueObject(after)) {
      const keys = Reflect.ownKeys(before);
      const afterKeys = Reflect.ownKeys(after);
      if (
        keys.length !== afterKeys.length ||
        (compareKeyOrder && keys.some((key, index) => key !== afterKeys[index]))
      )
        return false;
      for (const key of keys) {
        if (!hasOwnProperty(after, key)) return false;
        pending.push([Reflect.get(before, key), Reflect.get(after, key)]);
      }
    } else return false;
  }
  return true;
}
