import { SOURCE } from '../../constants/journalKinds';
import type { State } from '../../../../structures/state/types/state';
import { journalCall } from '../journal/journalCall';

/**
 * Keep a slot's stored source as it was at the operation's first touch, before it is overwritten.
 * @param state - The state; appends to `sourceTouched` and `sourceBefore` and stamps `sourceAt`.
 * @param at - An address slot about to receive a new stored source. A repeat touch in the same operation does nothing.
 *
 * The stamp and both lists are restored by a journaled undo when the operation fails.
 */
export function markSource(state: State, at: number) {
  if (state.sourceAt[at] === state.operation) return;
  // A failed operation leaves the stamp and the list as they were (journaled like every persistent write).
  {
    const previous = state.sourceAt[at];
    journalCall(state, SOURCE, () => {
        state.sourceAt[at] = previous;
        state.sourceTouched.pop();
        state.sourceBefore.pop();
      });
  }
  state.sourceAt[at] = state.operation;
  state.sourceTouched.push(at);
  state.sourceBefore.push(state.stored[at]);
}
