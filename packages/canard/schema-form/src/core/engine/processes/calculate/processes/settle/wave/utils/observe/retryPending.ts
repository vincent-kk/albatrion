import { GATE } from '../../../../../structures/graph/constants/occurrenceKinds';
import { isPresentation } from '../../../../../structures/graph/utils/isPresentation';
import type { State } from '../../../../../structures/state/types/state';
import { enqueue } from '../../../utils/queue/enqueue';
import { isAttached } from './isAttached';

/**
 * Run the rules that threw in an earlier operation again. Nothing they read may have changed, so a formula is also
 * marked to run on facts it has seen.
 * @param state - The state at the start of a settlement; empties `pending`, which this settlement fills again.
 */
export function retryPending(state: State): void {
  if (state.pending.size === 0) return;
  const thrown = [...state.pending];
  state.pending.clear();
  for (const id of thrown) {
    if (id >= state.kind.length || !isAttached(state, id)) continue;
    enqueue(state, id);
    if (state.kind[id] !== GATE && !isPresentation(state.kind[id]))
      state.work.retries.add(id);
  }
}
