/** Addressed registration storage, with the common single-reader bucket held inline. */
export class ReaderBuckets {
  private readonly buckets = new Map<string, number | number[]>();

  /** Number of addresses with at least one reader. */
  get size(): number {
    return this.buckets.size;
  }

  /** Whether the fact has at least one reader. */
  has(key: string): boolean {
    return this.buckets.has(key);
  }

  /** Read occurrence identities at this exact address in registration order. */
  get(key: string): readonly number[] | undefined {
    const readers = this.buckets.get(key);
    return typeof readers === 'number' ? [readers] : readers;
  }

  /** Visit the indexed addresses without materializing any buckets. */
  keys(): IterableIterator<string> {
    return this.buckets.keys();
  }

  /** Visit all occupied buckets for a complete index observation. */
  *values(): IterableIterator<readonly number[]> {
    for (const readers of this.buckets.values())
      yield typeof readers === 'number' ? [readers] : readers;
  }

  /**
   * Pin one reader bucket for a possible checkpoint rollback.
   * @param key - Edited facts address
   * @returns Restores the earlier registrations at that address
   */
  snapshot(key: string): () => void {
    const readers = this.buckets.get(key);
    const previous = Array.isArray(readers) ? readers.slice() : readers;
    return () => {
      if (previous === undefined) this.buckets.delete(key);
      else this.buckets.set(key, previous);
    };
  }

  /** Add a reader, keeping multiple incidences in their original order. */
  append(key: string, reader: number): void {
    const readers = this.buckets.get(key);
    if (readers === undefined) this.buckets.set(key, reader);
    else if (typeof readers === 'number')
      this.buckets.set(key, [readers, reader]);
    else readers.push(reader);
  }

  /** Remove every incidence of a retiring reader at this address. */
  withdraw(key: string, reader: number): void {
    const readers = this.buckets.get(key);
    if (readers === undefined) return;
    if (typeof readers === 'number') {
      if (readers === reader) this.buckets.delete(key);
      return;
    }
    const remaining = readers.filter((entry) => entry !== reader);
    if (remaining.length === 0) this.buckets.delete(key);
    else
      this.buckets.set(key, remaining.length === 1 ? remaining[0] : remaining);
  }
}
