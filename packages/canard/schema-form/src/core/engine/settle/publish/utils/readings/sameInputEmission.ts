import { isArray } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

import { isPlainValueObject } from '../../../utils/readings/isPlainValueObject';
import { isSameDeliveryValue } from './isSameDeliveryValue';

/**
 * Compare an input emission with a stored source, treating undefined object members as absent.
 * @param stored - Source at delivery close, with compound slots assembled
 * @param emitted - Installed input source or copied relay payload
 * @param emptyItem - Identity marking a confirmed empty item in the stored reading
 * @returns Whether the two contain the same data, with opaque members compared by identity
 */
export function sameInputEmission(
  stored: unknown,
  emitted: unknown,
  emptyItem?: object,
): boolean {
  const pending: [unknown, unknown][] = [[stored, emitted]];
  for (const [before, after] of pending) {
    if (emptyItem !== undefined && before === emptyItem) {
      if (after === null || after === undefined) continue;
      return false;
    }
    if (isSameDeliveryValue(before, after)) continue;
    if (isArray(before) && isArray(after)) {
      if (before.length !== after.length) return false;
      for (let index = 0; index < before.length; index++) {
        if (hasOwnProperty(before, index) !== hasOwnProperty(after, index))
          return false;
        pending.push([before[index], after[index]]);
      }
    } else if (isPlainValueObject(before) && isPlainValueObject(after)) {
      const keys = definedKeys(before);
      if (keys.length !== definedKeys(after).length) return false;
      for (const key of keys) {
        if (!hasOwnProperty(after, key)) return false;
        pending.push([Reflect.get(before, key), Reflect.get(after, key)]);
      }
    } else return false;
  }
  return true;
}

/**
 * Enumerate the object's own members that contribute a value.
 * @param value - Plain object read from the source or copied input
 * @returns Defined own string and symbol keys
 */
function definedKeys(value: object): (string | symbol)[] {
  return Reflect.ownKeys(value).filter(
    (key) => Reflect.get(value, key) !== undefined,
  );
}
