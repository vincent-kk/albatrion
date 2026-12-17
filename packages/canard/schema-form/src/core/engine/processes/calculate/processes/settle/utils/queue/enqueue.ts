import type { Form } from '../../../../structures/state/types/form';

/**
 * Add an occurrence once per revision to the work list, a binary min-heap keyed by rank.
 * @param form - The form; pushes onto `heap` and stamps `queuedAt` with the current revision.
 * @param occurrence - An occurrence id; one already queued in this revision is skipped.
 */
export function enqueue(form: Form, occurrence: number) {
  if (form.queuedAt[occurrence] === form.revision) return;
  form.queuedAt[occurrence] = form.revision;
  form.heap.push(occurrence);
}
