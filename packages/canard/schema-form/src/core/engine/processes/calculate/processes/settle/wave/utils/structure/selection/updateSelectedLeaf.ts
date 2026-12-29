import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { setLeaf } from '../../../../utils/cells/setLeaf';
import { enqueue } from '../../../../utils/queue/enqueue';

/**
 * Read a leaf again under the kinds of its new selection and let the next wave compare a changed formula or watch list.
 * @param state - The state in the layout step.
 * @param next - The live leaf.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedLeaf(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  if (after.accept !== before.accept || after.derived !== before.derived)
    setLeaf(
      state,
      next,
      state.readAccepted[next](state, next, state.stored[state.slot[next]]),
    );
  const isTurned =
    after.derived?.expression !== before.derived?.expression ||
    (after.derived && after.watch !== before.watch);
  if (isTurned) enqueue(state, next);
}
