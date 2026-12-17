import type { State } from '../../../../../structures/state/types/state';
import { enqueue } from '../../../utils/queue/enqueue';
import { isAttached } from './isAttached';

/**
 * MODEL 228: put every pending occurrence of the carried work list on this revision's work list: attached, and
 * reached later than it was last verified. The list is emptied; this settlement refills it.
 * @param state - The state; empties `pending` and queues the qualifying occurrences.
 */
export function enqueuePending(state: State) {
  const list = state.pending.splice(0);
  const storedCount = state.stored.length;
  for (const occurrence of list)
    if (occurrence < storedCount && state.queuedAt[occurrence] > state.verifiedAt[occurrence] && isAttached(state, occurrence))
      enqueue(state, occurrence);
}
