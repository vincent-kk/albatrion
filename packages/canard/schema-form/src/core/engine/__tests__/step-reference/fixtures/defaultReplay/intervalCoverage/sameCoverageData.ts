/**
 * Compare frozen array and plain-object channel contents with exact opaque references.
 * @param left - Value observed before the frozen computation
 * @param right - Value observed after the frozen computation
 * @returns Whether shape, order, keys and values are equal.
 */
export function sameCoverageData(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (
    typeof left !== 'object' ||
    left === null ||
    typeof right !== 'object' ||
    right === null
  )
    return false;
  const leftPrototype = Object.getPrototypeOf(left);
  if (
    leftPrototype !== Object.getPrototypeOf(right) ||
    (leftPrototype !== null &&
      leftPrototype !== Object.prototype &&
      leftPrototype !== Array.prototype)
  )
    return false;
  const keys = Reflect.ownKeys(left);
  const next = Reflect.ownKeys(right);
  return (
    keys.length === next.length &&
    keys.every(
      (key, index) =>
        key === next[index] &&
        sameCoverageData(Reflect.get(left, key), Reflect.get(right, key)),
    )
  );
}
