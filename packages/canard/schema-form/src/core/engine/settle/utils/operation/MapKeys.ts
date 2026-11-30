/**
 * Set view over a solved field map; keyed lookups visit no other fields.
 * @typeParam Key - Field lifetime identity
 */
export class MapKeys<Key> implements ReadonlySet<Key> {
  /** Completed solution's immutable field map. */
  private readonly __map__: ReadonlyMap<Key, unknown>;

  /**
   * Create a keyed view of completed liveness.
   * @param map - Frozen instance readings for this solution
   */
  constructor(map: ReadonlyMap<Key, unknown>) {
    this.__map__ = map;
  }

  /** Number of live fields in this version. */
  get size(): number {
    return this.__map__.size;
  }

  /**
   * Test whether this solution admits one lifetime.
   * @param key - Mount-local instance
   * @returns Whether the solution has its reading
   */
  has(key: Key): boolean {
    return this.__map__.has(key);
  }

  /** @returns Live identities in the solution's binding order. */
  keys(): ReturnType<Set<Key>['keys']> {
    return this.__map__.keys();
  }

  /** @returns Live identities in the solution's binding order. */
  values(): ReturnType<Set<Key>['values']> {
    return this.keys();
  }

  /** @returns Pairs suitable for explicit set traversal. */
  entries(): ReturnType<Set<Key>['entries']> {
    return new Set(this.__map__.keys()).entries();
  }

  /**
   * Visit each live identity only when a caller requests traversal.
   * @param callback - Visitor for the solution's identities
   * @param receiver - Optional receiver for the callback
   */
  forEach(
    callback: (value: Key, key: Key, set: ReadonlySet<Key>) => void,
    receiver?: unknown,
  ): void {
    for (const key of this.__map__.keys()) callback.call(receiver, key, key, this);
  }

  /** @returns Ordered live identities of this solution. */
  [Symbol.iterator](): ReturnType<Set<Key>['keys']> {
    return this.keys();
  }
}
