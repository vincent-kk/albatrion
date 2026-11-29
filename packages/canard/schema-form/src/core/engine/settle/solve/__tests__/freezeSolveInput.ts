/**
 * Freeze every reachable input object, including cyclic blueprint templates.
 * @param input - Current input owned by a test fixture
 * @returns The same deeply frozen object
 */
export const freezeSolveInput = <Value extends object>(input: Value): Value => {
  const seen = new WeakSet<object>();
  const pending: unknown[] = [input];
  for (const value of pending) {
    if (
      value === null ||
      (typeof value !== 'object' && typeof value !== 'function') ||
      seen.has(value)
    )
      continue;
    seen.add(value);
    if (value instanceof Map) {
      for (const [key, entry] of value) pending.push(key, entry);
      blockCollectionMutation(value, ['set', 'delete', 'clear']);
    } else if (value instanceof Set) {
      pending.push(...value);
      blockCollectionMutation(value, ['add', 'delete', 'clear']);
    }
    for (const key of Reflect.ownKeys(value)) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (descriptor && 'value' in descriptor) pending.push(descriptor.value);
    }
    Object.freeze(value);
  }
  return input;
};

/**
 * Turn attempted mutations of fixture collections into a failing purity test.
 * @param collection - A Map or Set owned by the fixture before freezing
 * @param methods - Built-ins that could mutate frozen collection internals
 */
function blockCollectionMutation(collection: object, methods: string[]): void {
  for (const method of methods)
    Object.defineProperty(collection, method, {
      value() {
        throw new Error('Solve attempted to mutate a frozen ' + method);
      },
    });
}
