/**
 * Observe explicit record scans while passing point lookups through unchanged.
 * @param map - Input view enumerated by a commit loop
 * @param visit - Called for each value yielded to the consumer
 * @returns A view with the original key and value identities
 */
export function countMapVisits<Key, Value>(
  map: ReadonlyMap<Key, Value>,
  visit: () => void,
): ReadonlyMap<Key, Value> {
  return new Proxy(map, {
    get(target, property) {
      if (property === 'values')
        return function* () {
          for (const value of target.values()) {
            visit();
            yield value;
          }
        };
      if (property === Symbol.iterator)
        return function* () {
          for (const entry of target) {
            visit();
            yield entry;
          }
        };
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}
