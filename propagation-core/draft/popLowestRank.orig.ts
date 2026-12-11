import type { Form } from '../../types/form';

/**
 * Remove and return the queued occurrence of lowest rank, restoring the heap order.
 * @param form - The form; shrinks `heap`, which must not be empty.
 * @returns The occurrence id that was at the top of the heap.
 */
export function popLowestRank(form: Form): number {
  const heap = form.heap;
  const rank = form.rank;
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
