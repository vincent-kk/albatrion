/**
 * Remove and return the entry of lowest rank from a binary min-heap, restoring the heap order. Serves the Solve's
 * queue (`form.heap` keyed by `form.rank`) and the default fill's ready candidates (positions keyed by merge order).
 * @param heap - The heap; shrinks by one entry and must not be empty.
 * @param rank - The key of each entry, indexed by the entry; read only.
 * @returns The entry that was at the top of the heap.
 */
export function popLowestRank(heap: number[], rank: ArrayLike<number>): number {
  const top = heap[0];
  const last = heap.pop()!;
  if (heap.length) {
    let at = 0;
    for (;;) {
      const l = 2 * at + 1;
      if (l >= heap.length) break;
      const c =
        l + 1 < heap.length && rank[heap[l + 1]] < rank[heap[l]] ? l + 1 : l;
      if (rank[heap[c]] >= rank[last]) break;
      heap[at] = heap[c];
      at = c;
    }
    heap[at] = last;
  }
  return top;
}
