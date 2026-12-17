/**
 * A binary min-heap of numeric indices ordered by a live external rank table.
 * Equal ranks retain the parent on insertion and favor the left child on removal.
 */
export class RankedIndexHeap {
  /** The caller owns the table and may extend it before queuing new indices. */
  private readonly __rank__: ArrayLike<number>;

  /** Indices in heap order, including duplicates. */
  private readonly __entries__: number[];

  /**
   * Builds a heap in linear time, with lower ranks taking priority.
   * @param rank - Supply a non-NaN number for each index before insertion.
   *   Keep its rank unchanged until every copy of that index leaves the heap.
   * @param values - Initial indices to copy in one pass, or omit to start empty.
   */
  constructor(rank: ArrayLike<number>, values?: Iterable<number>) {
    this.__rank__ = rank;
    const entries = (this.__entries__ =
      values === undefined ? [] : Array.from(values));
    for (let index = Math.floor(entries.length / 2) - 1; index >= 0; index--)
      this.__siftDown__(index, entries[index]);
  }

  /** Number of queued indices, counting repeated entries. */
  get size(): number {
    return this.__entries__.length;
  }

  /** Returns whether no indices are queued. */
  isEmpty(): boolean {
    return this.__entries__.length === 0;
  }

  /** Returns the lowest-ranked index without consuming it, or undefined when empty. */
  peek(): number | undefined {
    return this.__entries__[0];
  }

  /** Returns an independent copy in heap order. */
  toArray(): number[] {
    return this.__entries__.slice();
  }

  /**
   * Inserts one index, retaining its parent on a tie.
   * @param value - Index with a defined rank in the external table.
   */
  push(value: number): void {
    const entries = this.__entries__;
    const rank = this.__rank__;
    const priority = rank[value];
    let index = entries.length;
    entries.push(value);
    while (index > 0) {
      const parent = (index - 1) >>> 1;
      const entry = entries[parent];
      if (rank[entry] <= priority) break;
      entries[index] = entry;
      index = parent;
    }
    entries[index] = value;
  }

  /** Removes and returns the lowest-ranked index, or undefined when empty. */
  pop(): number | undefined {
    const entries = this.__entries__;
    if (entries.length === 0) return undefined;
    const minimum = entries[0];
    const last = entries.pop()!;
    if (entries.length > 0) this.__siftDown__(0, last);
    return minimum;
  }

  /** Removes all indices while retaining the external rank table. */
  clear(): void {
    this.__entries__.length = 0;
  }

  /**
   * Fills a slot above two ordered child subtrees.
   * @param start - Slot to restore during bulk construction or removal.
   * @param value - Index to place, stopping on an equal child rank.
   */
  private __siftDown__(start: number, value: number): void {
    const entries = this.__entries__;
    const rank = this.__rank__;
    const priority = rank[value];
    const length = entries.length;
    let index = start;
    while (true) {
      const left = 2 * index + 1;
      if (left >= length) break;
      const right = left + 1;
      const child =
        right < length && rank[entries[right]] < rank[entries[left]]
          ? right
          : left;
      const entry = entries[child];
      if (rank[entry] >= priority) break;
      entries[index] = entry;
      index = child;
    }
    entries[index] = value;
  }
}
