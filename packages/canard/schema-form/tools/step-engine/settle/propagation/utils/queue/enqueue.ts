import type { Form } from '../../types/form';
import { pushByRank } from './pushByRank';

/**
 * Add an occurrence once per revision to the work list, a binary min-heap keyed by rank.
 * @param form - The form; pushes onto `heap` and stamps `queuedAt` with the current revision.
 * @param r - An occurrence id; one already queued in this revision is skipped.
 */
export function enqueue(form: Form, r: number) {
  if (form.queuedAt[r] === form.revision) return;
  form.queuedAt[r] = form.revision;
  pushByRank(form.heap, form.rank, r);
}
