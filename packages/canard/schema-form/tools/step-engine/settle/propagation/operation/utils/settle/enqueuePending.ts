import type { Form } from '../../../types/form';
import { enqueue } from '../../../utils/queue/enqueue';
import { isAttached } from './isAttached';

/**
 * MODEL 228: put every pending occurrence of the carried work list on this revision's work list: attached, and
 * reached later than it was last verified. The list is emptied; this settlement refills it.
 * @param form - The form; empties `pending` and queues the qualifying occurrences.
 */
export function enqueuePending(form: Form) {
  const list = form.pending.splice(0);
  const n = form.stored.length;
  for (const p of list)
    if (p < n && form.queuedAt[p] > form.verifiedAt[p] && isAttached(form, p))
      enqueue(form, p);
}
