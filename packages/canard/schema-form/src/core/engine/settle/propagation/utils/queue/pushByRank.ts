/**
 * Add an entry to a binary min-heap, restoring the heap order: the counterpart of `popLowestRank`. Serves the Solve's
 * queue (`form.heap` keyed by `form.rank`) and the default fill's ready candidates (positions keyed by merge order).
 * @param heap - The heap; grows by one entry.
 * @param rank - The key of each entry, indexed by the entry; read only.
 * @param entry - The entry to add; an entry already in the heap is added again.
 */
export function pushByRank(heap: number[], rank: ArrayLike<number>, entry: number): void {
  let at = heap.length;
  heap.push(entry);
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (rank[heap[up]] <= rank[entry]) break;
    heap[at] = heap[up];
    at = up;
  }
  heap[at] = entry;
}
