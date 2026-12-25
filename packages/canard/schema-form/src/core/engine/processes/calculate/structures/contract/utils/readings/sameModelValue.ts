import { isArray, isPlainObject } from '@winglet/common-utils/filter';
import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Compare model values by content and opaque values by their identity. Only a pair of different references is looked
 * into, and the pairs wait in a list, so the depth of a value is not limited by the call stack.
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
  // Two entries per pair, so that a waiting pair needs no array of its own.
  const pending: unknown[] = [left, right];
  while (pending.length > 0) {
    const after = pending.pop();
    const before = pending.pop();
    if (before === after || (Number.isNaN(before) && Number.isNaN(after)))
      continue;
    if (isArray(before) && isArray(after)) {
      if (before.length !== after.length) return false;
      for (let index = 0; index < before.length; index++) {
        const item: unknown = before[index];
        const other: unknown = after[index];
        if (item !== other) pending.push(item, other);
        // An empty position reads as `undefined` too, and is not one that holds it.
        else if (
          item === undefined &&
          hasOwnProperty(before, index) !== hasOwnProperty(after, index)
        )
          return false;
      }
    } else if (isPlainObject(before) && isPlainObject(after)) {
      const keys = listOwnKeys(before);
      const afterKeys = listOwnKeys(after);
      if (keys.length !== afterKeys.length) return false;
      for (let index = 0; index < keys.length; index++) {
        const key = keys[index];
        if (
          key !== afterKeys[index] &&
          (compareKeyOrder || !hasOwnProperty(after, key))
        )
          return false;
        const item: unknown = before[key];
        const other: unknown = after[key];
        if (item !== other) pending.push(item, other);
      }
    } else return false;
  }
  return true;
}

/**
 * List the own keys as `Reflect.ownKeys` does. The runtime answers these two calls from the shape of the object, and
 * that one only by building every key again, which takes most of the comparison of a wide object.
 */
const listOwnKeys = (value: object): (string | symbol)[] => {
  const names = Object.getOwnPropertyNames(value);
  const symbols = Object.getOwnPropertySymbols(value);
  return symbols.length > 0 ? [...names, ...symbols] : names;
};
