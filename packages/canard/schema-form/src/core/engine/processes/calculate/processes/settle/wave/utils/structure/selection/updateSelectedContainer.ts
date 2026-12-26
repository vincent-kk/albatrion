import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { markChanged } from '../../../../utils/cells/markChanged';
import { touchChildren } from '../../../../utils/queue/touchChildren';
import { turnsNull } from './turnsNull';

/**
 * Read a container that holds null again when its new selection starts or stops accepting null: only an accepted null
 * is its value and hides its children.
 * @param state - The state in the layout step; queues the children.
 * @param next - The live container.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedContainer(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  if (
    state.stored[state.slot[next]] !== null ||
    !turnsNull(before, after)
  )
    return;
  markChanged(state, next);
  touchChildren(state, next);
}
