/** A binary heap ordered by a comparator. Ties keep the parent or last entry in place. */
export class Heap<T> {
  /** Internal heap; parents are ordered before their children. */
  private readonly __entries__: T[];

  /** Ordering captured for the lifetime of the heap. */
  private readonly __comparator__: (left: T, right: T) => number;

  /**
   * Creates a heap by restoring heap order from the last parent to the root.
   * @param comparator - Return a negative number to put the left entry first,
   *   a positive number to put the right entry first, or zero for a tie.
   *   The order must be consistent and the result must never be NaN.
   * @param values - Initial entries, copied from the iterable in linear time. Omit to start empty.
   */
  constructor(comparator: (left: T, right: T) => number, values?: Iterable<T>) {
    this.__comparator__ = comparator;
    const entries = (this.__entries__ =
      values === undefined ? [] : Array.from(values));
    for (let index = Math.floor(entries.length / 2) - 1; index >= 0; index--)
      this.__siftDown__(index, entries[index]);
  }

  /** Number of queued entries, including duplicates. */
  get size(): number {
    return this.__entries__.length;
  }

  /** Returns whether the heap stores zero entries. */
  isEmpty(): boolean {
    return this.__entries__.length === 0;
  }

  /** Returns the first entry in comparator order without removing it, or undefined when empty. */
  peek(): T | undefined {
    return this.__entries__[0];
  }

  /** Returns a shallow copy of the entries in internal heap order. */
  toArray(): T[] {
    return this.__entries__.slice();
  }

  /**
   * Inserts an entry while retaining the parent when priorities tie.
   * @param value - Value to queue, which can already be present.
   */
  push(value: T): void {
    const entries = this.__entries__;
    const compare = this.__comparator__;
    let index = entries.length;
    entries.push(value);
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (compare(entries[parent], value) <= 0) break;
      entries[index] = entries[parent];
      index = parent;
    }
    entries[index] = value;
  }

  /** Removes the first entry in comparator order, or returns undefined when the heap is empty. */
  pop(): T | undefined {
    const entries = this.__entries__;
    if (entries.length === 0) return undefined;

    const first = entries[0];
    const last = entries.pop()!;
    if (entries.length > 0) this.__siftDown__(0, last);
    return first;
  }

  /** Removes all entries and keeps the heap ready for reuse with the same comparator. */
  clear(): void {
    this.__entries__.length = 0;
  }

  /**
   * Restores heap order below a slot whose child subtrees are already heaps.
   * @param start - Index of the slot to fill.
   * @param value - Entry to place, staying at its current slot on a tie.
   */
  private __siftDown__(start: number, value: T): void {
    const entries = this.__entries__;
    const compare = this.__comparator__;
    let index = start;
    while (true) {
      const left = 2 * index + 1;
      if (left >= entries.length) break;
      const right = left + 1;
      const child =
        right < entries.length && compare(entries[right], entries[left]) < 0
          ? right
          : left;
      if (compare(entries[child], value) >= 0) break;
      entries[index] = entries[child];
      index = child;
    }
    entries[index] = value;
  }
}
