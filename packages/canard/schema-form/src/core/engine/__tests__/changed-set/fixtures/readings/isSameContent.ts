/**
 * Compare two values by content: own keys in the same order, array holes distinct from
 * `undefined`, leaves and functions by `Object.is`, dates by time. This is the finest content
 * equality, finer than every channel equality of the engine.
 * @param left - First value
 * @param right - Second value
 * @returns Whether the two values have the same content
 */
export function isSameContent(left: unknown, right: unknown): boolean {
  return compare(left, right, new Map());
}

/** Recursive step with a guard for shared or cyclic references. */
function compare(
  left: unknown,
  right: unknown,
  seen: Map<object, object>,
): boolean {
  if (Object.is(left, right)) return true;
  if (typeof left !== 'object' || typeof right !== 'object') return false;
  if (left === null || right === null) return false;
  if (seen.get(left) === right) return true;
  seen.set(left, right);
  if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right))
    return false;
  if (left instanceof Date) return left.getTime() === (right as Date).getTime();
  const leftKeys = Reflect.ownKeys(left);
  const rightKeys = Reflect.ownKeys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  for (let index = 0; index < leftKeys.length; index++) {
    const key = leftKeys[index];
    if (key !== rightKeys[index]) return false;
    if (!compare(Reflect.get(left, key), Reflect.get(right, key), seen))
      return false;
  }
  return true;
}
