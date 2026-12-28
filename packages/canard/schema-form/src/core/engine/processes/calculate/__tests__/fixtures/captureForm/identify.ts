const tokens = new WeakMap<object, symbol>();

/**
 * Give an object a value that is equal only to itself, so that a deep comparison of two copies tells one object from
 * another with the same content.
 * @param value - Any value.
 * @returns A symbol that stands for the object; any other value as it is.
 */
export function identify(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  let token = tokens.get(value);
  if (!token) tokens.set(value, (token = Symbol('object')));
  return token;
}
