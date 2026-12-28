import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { findAppliedHandler } from '../../../../utils/selections/findAppliedHandler';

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
  const rules = state.template[next].injectionRules?.get(state.local[next]);
  if (
    rules &&
    findAppliedHandler(rules, before.selections) !==
      findAppliedHandler(rules, after.selections)
  )
    state.work.handlerQueue.add(next);
}
