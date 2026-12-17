import type { State } from '../../../../../structures/state/types/state';
import type { SelectedFacts } from '../../../../../structures/graph/types/selection';
import { setLeaf } from '../../../utils/cells/setLeaf';
import { enqueue } from '../../../utils/queue/enqueue';

/** Recompute the accepted reading and force a newly selected formula. */
export function updateSelectedLeaf(state: State, next: number, before: SelectedFacts, after: SelectedFacts): void {
  if (after.accept !== before.accept || after.derived !== before.derived)
    setLeaf(state, next, state.readAccepted[next](state, next, state.stored[state.slot[next]]));
  if (after.derived?.expression !== before.derived?.expression)
    state.selectionTopoAt = state.revision;
  if (after.derived && after.derived.expression !== before.derived?.expression) {
    state.forcedAt[next] = state.revision;
    enqueue(state, next);
  }
  if (before.derived && !after.derived) state.detachedRules?.add(next);
}
