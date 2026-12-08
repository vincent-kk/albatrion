/**
 * The producing equality of design 4 sentence 4 with the reviewer's precision: the same
 * prototype, own keys (array indices included, so a hole differs from `undefined`) in the same
 * order, plain objects and arrays compared entry by entry, every other value by `Object.is`.
 * Written from the design text; it imports nothing from the engine.
 * @param left - Value held before
 * @param right - Value computed now
 * @returns Whether a producer may hand on the held value
 */
export function isSameProducedValue(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!isPlainContainer(left) || !isPlainContainer(right)) return false;
  if (Object.getPrototypeOf(left) !== Object.getPrototypeOf(right))
    return false;
  const leftKeys = Reflect.ownKeys(left);
  const rightKeys = Reflect.ownKeys(right);
  if (leftKeys.length !== rightKeys.length) return false;
  for (let index = 0; index < leftKeys.length; index++) {
    const key = leftKeys[index];
    if (key !== rightKeys[index]) return false;
    if (!isSameProducedValue(Reflect.get(left, key), Reflect.get(right, key)))
      return false;
  }
  return true;
}

/** An array, or an object whose prototype is `Object.prototype` or null. */
function isPlainContainer(value: unknown): value is object {
  if (typeof value !== 'object' || value === null) return false;
  if (Array.isArray(value)) return true;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
