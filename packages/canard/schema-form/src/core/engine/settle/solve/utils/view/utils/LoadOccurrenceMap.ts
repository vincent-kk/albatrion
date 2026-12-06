/**
 * A read-only keyed view of one load fact (types or strategies) over a Solve's LoadOccurrences: every read is
 * answered from the occurrences, so the map holds no entry of its own.
 */
export class LoadOccurrenceMap<Value> extends Map<string, Value> {
  /**
   * @param readKeys - Keys in the general run's insertion order
   * @param read - The fact of one key, or absence when the general run publishes none for it
   */
  constructor(
    private readonly readKeys: () => Iterable<string>,
    private readonly read: (key: string) => Value | undefined,
  ) {
    super();
  }

  /** @returns The fact of the key, or absence */
  get(key: string): Value | undefined {
    return this.read(key);
  }

  /** @returns Whether the general run publishes the key */
  has(key: string): boolean {
    return this.read(key) !== undefined;
  }

  /** @returns The number of published keys */
  get size(): number {
    let size = 0;
    for (const _ of this.keys()) size++;
    return size;
  }

  /** @returns Published keys in insertion order */
  *keys(): MapIterator<string> {
    for (const [key] of this.entries()) yield key;
  }

  /** @returns Published keys and facts in insertion order */
  *entries(): MapIterator<[string, Value]> {
    for (const key of this.readKeys()) {
      const value = this.read(key);
      if (value !== undefined) yield [key, value];
    }
  }

  /** @returns Published facts in insertion order */
  *values(): MapIterator<Value> {
    for (const [, value] of this.entries()) yield value;
  }

  /** @returns The same iterator as entries */
  [Symbol.iterator](): MapIterator<[string, Value]> {
    return this.entries();
  }

  /**
   * Visit every published key with map callback semantics.
   * @param callback - Visitor receiving the value, key and this map
   * @param receiver - Optional this value supplied to the visitor
   */
  forEach(callback: (value: Value, key: string, map: Map<string, Value>) => void, receiver?: unknown): void {
    for (const [key, value] of this.entries()) callback.call(receiver, value, key, this);
  }
}
