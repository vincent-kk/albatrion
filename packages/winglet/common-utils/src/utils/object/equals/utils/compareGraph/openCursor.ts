import {
  ARRAY_TAG,
  ERROR_TAG,
  MAP_TAG,
  OBJECT_TAG,
} from '@/common-utils/constant/typeTag';
import { getTypeTag } from '@/common-utils/libs/getTypeTag';
import { hasOwnProperty } from '@/common-utils/libs/hasOwnProperty';
import { isPlainObject } from '@/common-utils/utils/filter/isPlainObject';

import { countRetainedKeys } from '../countRetainedKeys';
import { equalsBuiltin } from '../equalsBuiltin';

/** A position in an array, own-key list, or native map iterator. */
export type Cursor =
  | {
      kind: 'array';
      left: unknown[];
      right: unknown[];
      index: number;
      length: number;
    }
  | {
      kind: 'keys';
      left: object;
      right: object;
      index: number;
      keys: PropertyKey[];
    }
  | {
      kind: 'map';
      entries: IterableIterator<[unknown, unknown]>;
      right: Map<unknown, unknown>;
    };

/** Intrinsic Map iterator factory, independent of receiver overrides. */
const mapEntries = Map.prototype.entries;

/**
 * Checks a pair's shape and opens a cursor only when children remain to compare.
 * @param left - First object.
 * @param right - Second object.
 * @param omits - Keys excluded from own-key comparison.
 * @param stable - Whether to use the extended key and view policies.
 * @returns A final verdict or a cursor for the remaining values.
 */
export function openCursor(
  left: object,
  right: object,
  omits: Set<PropertyKey> | null,
  stable: boolean,
): Cursor | boolean {
  if (Array.isArray(left)) {
    if (!Array.isArray(right) || left.length !== right.length) return false;
    if (
      (Symbol.toStringTag in left && getTypeTag(left) !== ARRAY_TAG) ||
      (Symbol.toStringTag in right && getTypeTag(right) !== ARRAY_TAG)
    )
      return false;
    return { kind: 'array', left, right, index: 0, length: left.length };
  }
  if (Array.isArray(right)) return false;

  const tag = getTypeTag(left);
  if (tag !== getTypeTag(right)) return false;
  let keys: PropertyKey[];
  let rightKeys: PropertyKey[];
  if (tag === OBJECT_TAG) {
    if (!isPlainObject(left) || !isPlainObject(right)) return false;
    keys = stable ? Reflect.ownKeys(left) : Object.keys(left);
    rightKeys = stable ? Reflect.ownKeys(right) : Object.keys(right);
  } else {
    const state = equalsBuiltin(left, right, tag, stable);
    if (typeof state === 'boolean') return state;
    if (tag === MAP_TAG)
      return {
        kind: 'map',
        entries: mapEntries.call(left as Map<unknown, unknown>),
        right: right as Map<unknown, unknown>,
      };
    keys = readBuiltinKeys(left, tag, stable, state ?? 0);
    rightKeys = readBuiltinKeys(right, tag, stable, state ?? 0);
  }
  const matchesCount = omits
    ? countRetainedKeys(keys, omits) === countRetainedKeys(rightKeys, omits)
    : keys.length === rightKeys.length;
  return matchesCount && { kind: 'keys', left, right, index: 0, keys };
}

/**
 * Collects keys that still need comparison.
 * @param value - Object whose remaining own keys are needed.
 * @param tag - Validated object tag.
 * @param stable - Whether to include every own key.
 * @param comparedIndexCount - Leading enumerable typed-array indices already compared.
 * @returns Remaining keys, including own Error slots when present.
 */
function readBuiltinKeys(
  value: object,
  tag: string,
  stable: boolean,
  comparedIndexCount: number,
): PropertyKey[] {
  if (stable) return Reflect.ownKeys(value);
  const keys = Object.keys(value);
  if (tag === ERROR_TAG)
    for (const key of ['cause', 'errors'])
      if (hasOwnProperty(value, key) && !keys.includes(key)) keys.push(key);
  return comparedIndexCount === 0 ? keys : keys.slice(comparedIndexCount);
}
