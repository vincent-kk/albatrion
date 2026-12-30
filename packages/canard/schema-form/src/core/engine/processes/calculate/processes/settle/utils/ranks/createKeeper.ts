/**
 * Create what keeps one result for each key of an owner, for as long as it is held itself.
 * @returns Reads the result, and creates it at the first use.
 */
export function createKeeper<Owner, Key, Result extends object>(): (
  owner: Owner,
  key: Key,
  create: () => Result,
) => Result {
  const kept = new Map<Owner, Map<Key, Result>>();
  return (owner, key, create) => {
    const known: Map<Key, Result> = kept.get(owner) ?? new Map();
    kept.set(owner, known);
    const result = known.get(key) ?? create();
    known.set(key, result);
    return result;
  };
}
