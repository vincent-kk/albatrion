import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Compare acyclic input and the working reading, treating opaque leaves as references.
 * @param left - Published reading with earlier writes of the step applied
 * @param right - Proposed raw value or merged contents
 * @returns Whether the write would leave every working reading unchanged
 */
export function equalWorkingValue(left: unknown, right: unknown): boolean {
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
    } else if (isPlainObject(before) && isPlainObject(after)) {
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
