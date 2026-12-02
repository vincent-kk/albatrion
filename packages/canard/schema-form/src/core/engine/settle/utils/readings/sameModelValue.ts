import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isPlainValueObject } from './isPlainValueObject';

/**
 * Compare model values by content and opaque values by their identity.
 * @param left - Reading or raw input for the first endpoint
 * @param right - Reading or raw input for the second endpoint
 * @returns Whether both values contain the same data
 */
export function sameModelValue(left: unknown, right: unknown): boolean {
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
      if (keys.length !== Reflect.ownKeys(after).length) return false;
      for (const key of keys) {
        if (!hasOwnProperty(after, key)) return false;
        pending.push([Reflect.get(before, key), Reflect.get(after, key)]);
      }
    } else return false;
  }
  return true;
}
