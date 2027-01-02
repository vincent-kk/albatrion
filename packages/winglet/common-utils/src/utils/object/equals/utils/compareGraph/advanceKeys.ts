import { hasOwnProperty } from '@/common-utils/libs/hasOwnProperty';
import { isSameValueZero } from '@/common-utils/libs/isSameValueZero';

/** The next child is already read. Clearing nextLeft marks a suspended scan. */
export type KeyCursor = {
  kind: 'keys';
  left: object;
  right: object;
  keys: PropertyKey[];
  index: number;
  nextLeft: object | undefined;
  nextRight: object;
};

/**
 * Reads equal keys in place, suspending only when an object pair needs traversal.
 * @param left - Owner of the key snapshot.
 * @param right - Object checked for own properties in the same order.
 * @param keys - Original snapshot including omitted keys.
 * @param omits - Keys excluded from the comparison.
 * @param start - First unread position after the previous child.
 * @returns A final verdict or a cursor carrying the next pair without rereading it.
 */
export function advanceKeys(
  left: object,
  right: object,
  keys: PropertyKey[],
  omits: Set<PropertyKey> | null,
  start: number,
): KeyCursor | boolean {
  for (let index = start; index < keys.length; index++) {
    const key = keys[index];
    if (omits?.has(key)) continue;
    if (!hasOwnProperty(right, key)) return false;
    const nextLeft = Reflect.get(left, key);
    const nextRight = Reflect.get(right, key);
    if (isSameValueZero(nextLeft, nextRight)) continue;
    if (
      nextLeft === null ||
      nextRight === null ||
      typeof nextLeft !== 'object' ||
      typeof nextRight !== 'object'
    )
      return false;
    return {
      kind: 'keys',
      left,
      right,
      index: index + 1,
      keys,
      nextLeft,
      nextRight,
    };
  }
  return true;
}
