/**
 * Set a key on an object the computing part builds (an output, a source, a copy) as an own enumerable data property,
 * whatever its name ("plain JSON in and out"): an assignment to `__proto__` would set the prototype instead. The rule
 * mirrors the product's writeObjectKey.ts:9-16.
 * @param target - The object being built; gains or replaces the key.
 * @param key - A property name.
 * @param value - The value.
 */
export function setOwnKey(target: Record<string, unknown>, key: string, value: unknown): void {
  if (key === '__proto__') Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true });
  else target[key] = value;
}
