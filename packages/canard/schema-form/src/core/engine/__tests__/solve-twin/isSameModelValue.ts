import { hasOwnProperty } from '@winglet/common-utils/lib';

/**
 * Compare two observed values by the model's equality of values, written here without engine code:
 * leaves by `Object.is` (the signs of zero differ, NaN equals NaN), arrays by position with holes
 * distinct from `undefined`, plain records by their own enumerable keys in any order, maps by key and
 * sets by member in any order, dates by time. Prototypes are not compared, because the cold Solve
 * builds its records in another module instance. Functions are equal when they are the same
 * function or have the same source text, and unregistered symbols when they have the same
 * description, because the cold Solve builds new closures and module sentinels of the same code.
 * @param left - Value observed in the kept Solve
 * @param right - Value observed in the cold Solve
 * @param seen - Pairs under comparison; a pair met again is taken as equal, so cycles terminate
 * @returns Whether the two values are equal
 */
export function isSameModelValue(
  left: unknown,
  right: unknown,
  seen: Map<object, object> = new Map(),
): boolean {
  if (Object.is(left, right)) return true;
  if (
    (typeof left === 'function' && typeof right === 'function') ||
    (typeof left === 'symbol' && typeof right === 'symbol' &&
      Symbol.keyFor(left) === undefined && Symbol.keyFor(right) === undefined)
  )
    return String(left) === String(right);
  if (typeof left !== 'object' || typeof right !== 'object' || !left || !right)
    return false;
  if (seen.get(left) === right) return true;
  seen.set(left, right);
  if (Array.isArray(left) || Array.isArray(right))
    return Array.isArray(left) && Array.isArray(right) && isSameArray(left, right, seen);
  if (left instanceof Date || right instanceof Date)
    return left instanceof Date && right instanceof Date && left.getTime() === right.getTime();
  if (left instanceof Map || right instanceof Map || left instanceof Set || right instanceof Set)
    return isSameCollection(left, right, seen);
  const keys = Object.keys(left);
  if (keys.length !== Object.keys(right).length) return false;
  for (const key of keys)
    if (
      !hasOwnProperty(right, key) ||
      !isSameModelValue(Reflect.get(left, key), Reflect.get(right, key), seen)
    )
      return false;
  return true;
}

/** Arrays: same length, same holes, equal members at each position. */
function isSameArray(left: unknown[], right: unknown[], seen: Map<object, object>): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++)
    if ((index in left) !== (index in right) || !isSameModelValue(left[index], right[index], seen))
      return false;
  return true;
}

/** Maps by key with equal values, sets by member; both by `Object.is` on keys and members. */
function isSameCollection(left: object, right: object, seen: Map<object, object>): boolean {
  if (left instanceof Map && right instanceof Map)
    return left.size === right.size &&
      [...left].every(([key, value]) => right.has(key) && isSameModelValue(value, right.get(key), seen));
  if (left instanceof Set && right instanceof Set)
    return left.size === right.size && [...left].every((member) => right.has(member));
  return false;
}
