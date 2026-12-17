import type { Form } from '../../../../../structures/state/types/form';
import { enqueue } from '../../../utils/queue/enqueue';
import { isAttached } from './isAttached';

/**
 * MODEL 228: put every pending occurrence of the carried work list on this revision's work list: attached, and
 * reached later than it was last verified. The list is emptied; this settlement refills it.
 * @param form - The form; empties `pending` and queues the qualifying occurrences.
 */
export function enqueuePending(form: Form) {
  const list = form.pending.splice(0);
  const storedCount = form.stored.length;
  for (const occurrence of list)
    if (occurrence < storedCount && form.queuedAt[occurrence] > form.verifiedAt[occurrence] && isAttached(form, occurrence))
      enqueue(form, occurrence);
}
