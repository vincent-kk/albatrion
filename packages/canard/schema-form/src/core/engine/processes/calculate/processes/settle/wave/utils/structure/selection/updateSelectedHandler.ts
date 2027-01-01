import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';

/**
 * Let the next wave ask the handler of a live field when another declaration's handler applies now, or none does. The value
 * of the field can be the one it was.
 * @param state - The state in the layout step; `handlerQueue` may gain the field.
 * @param next - The live field.
 * @param before - Facts before the selection changed.
 * @param after - Facts after it changed.
 */
export function updateSelectedHandler(
  state: State,
  next: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  if (before.handler !== after.handler) state.work.handlerQueue.add(next);
}
