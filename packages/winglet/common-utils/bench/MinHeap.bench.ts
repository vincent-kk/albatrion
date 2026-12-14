import { bench, describe } from 'vitest';

import { MinHeap, RankedIndexHeap } from '@/common-utils';

// Frozen reference from schema-form's settle/propagation/utils/queue.
/**
 * Add an entry to a binary min-heap, restoring the heap order: the counterpart of `popLowestRank`. Serves the Solve's
 * queue (`form.heap` keyed by `form.rank`) and the default fill's ready candidates (positions keyed by merge order).
 * @param heap - The heap; grows by one entry.
 * @param rank - The key of each entry, indexed by the entry; read only.
 * @param entry - The entry to add; an entry already in the heap is added again.
 */
function pushByRank(heap: number[], rank: ArrayLike<number>, entry: number): void {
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
/**
 * Remove and return the entry of lowest rank from a binary min-heap, restoring the heap order. Serves the Solve's
 * queue (`form.heap` keyed by `form.rank`) and the default fill's ready candidates (positions keyed by merge order).
 * @param heap - The heap; shrinks by one entry and must not be empty.
 * @param rank - The key of each entry, indexed by the entry; read only.
 * @returns The entry that was at the top of the heap.
 */
function popLowestRank(heap: number[], rank: ArrayLike<number>): number {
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

/** Deterministic ranks include ties and keep setup out of the timed loops. */
const ranks: number[] = [];
let seed = 17;
for (let index = 0; index < 10_000; index++) {
  seed = (seed * 48271) % 2147483647;
  ranks.push(seed % 4096);
}

/** Compare entry indices by their external rank. */
const compare = (left: number, right: number) => ranks[left] - ranks[right];

for (const initialSize of [10_000, 256]) {
  describe(`10,000 pushes and pops, initial batch ${initialSize}`, () => {
    bench('engine', () => {
      const heap: number[] = [];
      for (let index = 0; index < initialSize; index++)
        pushByRank(heap, ranks, index);
      for (let index = initialSize; index < ranks.length; index++) {
        popLowestRank(heap, ranks);
        pushByRank(heap, ranks, index);
      }
      while (heap.length) popLowestRank(heap, ranks);
    });

    bench('MinHeap', () => {
      const heap = new MinHeap<number>(compare);
      for (let index = 0; index < initialSize; index++) heap.push(index);
      for (let index = initialSize; index < ranks.length; index++) {
        heap.pop();
        heap.push(index);
      }
      while (heap.size) heap.pop();
    });

    bench('RankedIndexHeap', () => {
      const heap = new RankedIndexHeap(ranks);
      for (let index = 0; index < initialSize; index++) heap.push(index);
      for (let index = initialSize; index < ranks.length; index++) {
        heap.pop();
        heap.push(index);
      }
      while (heap.size) heap.pop();
    });
  });
}
