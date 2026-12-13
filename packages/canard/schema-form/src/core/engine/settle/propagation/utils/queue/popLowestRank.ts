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
      const leftChild = 2 * at + 1;
      if (leftChild >= heap.length) break;
      const childIndex =
        leftChild + 1 < heap.length && rank[heap[leftChild + 1]] < rank[heap[leftChild]] ? leftChild + 1 : leftChild;
      if (rank[heap[childIndex]] >= rank[last]) break;
      heap[at] = heap[childIndex];
      at = childIndex;
    }
    heap[at] = last;
  }
  return top;
}
