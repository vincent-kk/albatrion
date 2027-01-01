import type { State } from '../../../../../structures/state/types/state';
import { enqueue } from '../../../utils/queue/enqueue';
import { isAttached } from './isAttached';

/**
 * Look at the rules that threw in an earlier operation again, though nothing they read may have changed. Each knows by what it
 * remembers whether it has to run: a condition remembers nothing, and a formula the operation it threw in (`FACT_THREW_AT`).
 * @param state - The state at the start of a settlement; empties `pendingRules`, which this settlement fills again.
 */
export function retryPending(state: State): void {
  if (state.pendingRules.size === 0) return;
  const thrown = [...state.pendingRules];
  state.pendingRules.clear();
  for (const id of thrown)
    if (id < state.kind.length && isAttached(state, id)) enqueue(state, id);
}
