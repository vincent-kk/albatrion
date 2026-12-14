import { expect, it } from 'vitest';

import { MinHeap } from '../MinHeap';

it('peeks at the minimum without removing it', () => {
  const heap = new MinHeap<number>((left, right) => left - right);
  expect(heap.peek()).toBeUndefined();
  heap.push(4);
  heap.push(2);
  expect(heap.peek()).toBe(2);
  expect(heap.peek()).toBe(2);
  expect(heap.size).toBe(2);
  expect(heap.pop()).toBe(2);
  expect(heap.peek()).toBe(4);
});

it('distinguishes an empty heap from one holding undefined', () => {
  const heap = new MinHeap<undefined>(() => 0);
  expect(heap.isEmpty()).toBe(true);
  heap.push(undefined);
  expect(heap.isEmpty()).toBe(false);
  expect(heap.pop()).toBeUndefined();
  expect(heap.isEmpty()).toBe(true);
  heap.push(undefined);
  heap.clear();
  expect(heap.isEmpty()).toBe(true);
});

it('returns a detached copy in internal heap order', () => {
  const heap = new MinHeap<number>((left, right) => left - right);
  for (const value of [1, 4, 2]) heap.push(value);
  const values = heap.toArray();
  expect(values).toEqual([1, 4, 2]);
  values.splice(0, values.length, -1);
  expect(heap.toArray()).toEqual([1, 4, 2]);
  expect(heap.pop()).toBe(1);
});

it('heapifies a one-shot iterable with duplicates', () => {
  const values = (function* () {
    yield* [6, 2, 5, 2, 1];
  })();
  const heap = new MinHeap((left: number, right: number) => right - left, values);
  expect(heap.size).toBe(5);
  expect(Array.from({ length: 5 }, () => heap.pop())).toEqual([6, 5, 2, 2, 1]);
});

it('builds a descending input within a linear comparison budget', () => {
  const entryCount = 4096;
  const values = Array.from({ length: entryCount }, (_, index) => entryCount - index);
  let comparisonCount = 0;
  const heap = new MinHeap((left: number, right: number) => {
    comparisonCount++;
    return left - right;
  }, values);
  expect(heap.size).toBe(entryCount);
  expect(comparisonCount).toBeLessThanOrEqual(2 * entryCount);
  expect(heap.pop()).toBe(1);
  expect(values[0]).toBe(entryCount);
});

it('preserves the rank queue tie trace on insertion and removal', () => {
  const ranks = [0, 1, 1, 3, 2];
  const heap = new MinHeap<number>((left, right) => ranks[left] - ranks[right]);
  for (const entry of [0, 1, 2, 3, 4]) heap.push(entry);
  expect(Array.from({ length: 5 }, () => heap.pop())).toEqual([0, 1, 2, 4, 3]);
  const ties = new MinHeap<number>(() => 0);
  for (const entry of [0, 1, 2, 3]) ties.push(entry);
  expect(Array.from({ length: 4 }, () => ties.pop())).toEqual([0, 3, 2, 1]);
});

it('orders a deterministic mixed workload like a sorted reference', () => {
  const descending = (left: number, right: number) => right - left;
  const heap = new MinHeap(descending);
  const reference: number[] = [];
  let state = 17;
  for (let step = 0; step < 500; step++) {
    state = (state * 48271) % 2147483647;
    if (state % 3 === 0) {
      reference.sort(descending);
      expect(heap.pop()).toBe(reference.shift());
    } else {
      heap.push(state % 31);
      reference.push(state % 31);
    }
    expect(heap.size).toBe(reference.length);
  }
  expect(Array.from({ length: heap.size }, () => heap.pop())).toEqual(reference.sort(descending));
});

it('clears pending entries, retains the comparator, and returns object identities', () => {
  const heap = new MinHeap<{ rank: number }>((left, right) => left.rank - right.rank);
  const first = { rank: 1 };
  const second = { rank: 2 };
  expect(heap.pop()).toBeUndefined();
  heap.push(first);
  heap.clear();
  expect(heap.size).toBe(0);
  expect(heap.pop()).toBeUndefined();
  heap.push(second);
  heap.push(first);
  expect(heap.pop()).toBe(first);
  expect(heap.pop()).toBe(second);
});
