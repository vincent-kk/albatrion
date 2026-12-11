import type { Form } from '../../types/form';

/**
 * Add an occurrence once per revision to the work list, a binary min-heap keyed by rank.
 * @param form - The form; pushes onto `heap` and stamps `queuedAt` with the current revision.
 * @param r - An occurrence id; one already queued in this revision is skipped.
 */
export function enqueue(form: Form, r: number) {
  if (form.queuedAt[r] === form.revision) return;
  form.queuedAt[r] = form.revision;
  const rank = form.rank;
  const heap = form.heap;
  let at = heap.length;
  heap.push(r);
  while (at > 0) {
    const up = (at - 1) >> 1;
    if (rank[heap[up]] <= rank[r]) break;
    heap[at] = heap[up];
    at = up;
  }
  heap[at] = r;
}
