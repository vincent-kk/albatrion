import { expect, it } from 'vitest';

import { RankedIndexHeap } from '../RankedIndexHeap';

// Frozen engine reference from schema-form's settle/propagation/utils/queue.
function pushByRank(
  heap: number[],
  rank: ArrayLike<number>,
  entry: number,
): void {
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
function popLowestRank(heap: number[], rank: ArrayLike<number>): number {
  const top = heap[0];
  const last = heap.pop()!;
  if (heap.length) {
    let at = 0;
    for (;;) {
      const leftChild = 2 * at + 1;
      if (leftChild >= heap.length) break;
      const childIndex =
        leftChild + 1 < heap.length &&
        rank[heap[leftChild + 1]] < rank[heap[leftChild]]
          ? leftChild + 1
          : leftChild;
      if (rank[heap[childIndex]] >= rank[last]) break;
      heap[at] = heap[childIndex];
      at = childIndex;
    }
    heap[at] = last;
  }
  return top;
}

it.each([1, 7, 4096])(
  'matches the engine with %i distinct possible ranks',
  (rankCount) => {
    let seed = 17;
    const random = () => (seed = (seed * 48271) % 2147483647);
    const ranks = Array.from({ length: 256 }, () => random() % rankCount);
    const heap = new RankedIndexHeap(ranks);
    const reference: number[] = [];

    for (let step = 0; step < 2000; step++) {
      if (reference.length && random() % 2 === 0) {
        expect(heap.pop()).toBe(popLowestRank(reference, ranks));
      } else {
        const entry = random() % ranks.length;
        heap.push(entry);
        pushByRank(reference, ranks, entry);
      }
      expect(heap.peek()).toBe(reference[0]);
      expect(heap.size).toBe(reference.length);
      if (step % 50 === 0) expect(heap.toArray()).toEqual(reference);
    }
    while (reference.length)
      expect(heap.pop()).toBe(popLowestRank(reference, ranks));
    expect(heap.isEmpty()).toBe(true);
  },
);

it('keeps the moved entry on ties and picks the left child on a sibling tie', () => {
  const heap = new RankedIndexHeap([3, 1, 1, 1, 2], [0, 1, 2, 3, 4]);
  expect(heap.toArray()).toEqual([1, 3, 2, 0, 4]);
  expect(Array.from({ length: 5 }, () => heap.pop())).toEqual([1, 3, 2, 4, 0]);
  const ties = new RankedIndexHeap([1, 1, 1, 1], [0, 1, 2, 3]);
  expect(Array.from({ length: 4 }, () => ties.pop())).toEqual([0, 3, 2, 1]);
});

it('reads new ranks on growth and allows reuse after clearing', () => {
  const rank = [4];
  const heap = new RankedIndexHeap(rank);
  expect(heap.peek()).toBeUndefined();
  expect(heap.pop()).toBeUndefined();
  heap.push(0);
  rank.push(-1);
  heap.push(1);
  heap.push(1);
  expect(heap.peek()).toBe(1);
  expect(heap.size).toBe(3);
  heap.clear();
  expect(heap.isEmpty()).toBe(true);
  expect(heap.pop()).toBeUndefined();
  rank[0] = -2;
  heap.push(1);
  heap.push(0);
  expect(heap.pop()).toBe(0);
  expect(heap.peek()).toBe(1);
});

it('copies both the input and the exposed heap order', () => {
  const entries = [1, 0, 2];
  const heap = new RankedIndexHeap(new Int32Array([4, 9, 5]), entries);
  const snapshot = heap.toArray();
  expect(snapshot).toEqual([0, 1, 2]);
  expect(entries).toEqual([1, 0, 2]);
  snapshot.length = entries.length = 0;
  expect(heap.size).toBe(3);
  expect(heap.pop()).toBe(0);
});

it('heapifies a descending one-shot iterable with a linear rank-read budget', () => {
  const count = 4096;
  let reads = 0;
  const rank = new Proxy(
    Array.from({ length: count }, (_, index) => index),
    {
      get(target, key, receiver) {
        reads++;
        return Reflect.get(target, key, receiver);
      },
    },
  );
  function* descending() {
    for (let index = count - 1; index >= 0; index--) yield index;
  }
  const heap = new RankedIndexHeap(rank, descending());
  expect(heap.size).toBe(count);
  expect(reads).toBeLessThanOrEqual(4 * count);
  expect(Array.from({ length: count }, () => heap.pop())).toEqual(
    Array.from({ length: count }, (_, index) => index),
  );
});
