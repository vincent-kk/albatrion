/**
 * Count consumed predecessor entries without changing lookup, insertion order or size.
 * @param prior - Lifetime membership supplied by the producer
 * @param visit - Observer armed by the measurement around one operation
 * @returns Membership with each form of iteration accounted for.
 */
export function observePriorLiveIterations<Key>(
  prior: ReadonlySet<Key>,
  visit: () => void,
): ReadonlySet<Key> {
  return {
    get size() { return prior.size; },
    has: (key) => prior.has(key),
    [Symbol.iterator]: () => read(prior[Symbol.iterator]()),
    keys: () => read(prior.keys()),
    values: () => read(prior.values()),
    entries: () => read(prior.entries()),
    forEach(callback, receiver) {
      prior.forEach((value, key) => {
        visit();
        callback.call(receiver, value, key, prior);
      });
    },
  };

  /**
   * Forward the consumed values until the original iterator closes.
   * @param iterator - Ordered predecessor membership cursor
   * @returns Cursor accounting for the values actually requested.
   */
  function* read<Value>(iterator: SetIterator<Value>): SetIterator<Value> {
    for (const value of iterator) {
      visit();
      yield value;
    }
  }
}
