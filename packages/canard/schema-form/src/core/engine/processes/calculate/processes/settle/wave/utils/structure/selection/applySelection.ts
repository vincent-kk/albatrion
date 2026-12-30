import {
  ARRAY,
  LEAF,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { closeNames } from '../settleFlips/closeNames';
import { updateSelectedContainer } from './updateSelectedContainer';
import { updateSelectedFlags } from './updateSelectedFlags';
import { updateSelectedHandler } from './updateSelectedHandler';
import { updateSelectedLeaf } from './updateSelectedLeaf';
import { updateSelectedOutput } from './updateSelectedOutput';
import { updateSelectedRequired } from './updateSelectedRequired';

/**
 * Dispatch a selection's new facts to the presentation rules, the required marks and the reading of its live field.
 * @param state - The state after the liveness of the field followed the selection.
 * @param id - The selection's occurrence.
 * @param before - Its facts before this layout step.
 * @param after - Its facts now.
 */
export function applySelection(
  state: State,
  id: number,
  before: SelectedFacts,
  after: SelectedFacts,
): void {
  const instance = state.instanceMap[id];
  updateSelectedFlags(state, instance, before, after);
  const next = after.field < 0 ? -1 : instance[after.field];
  if (next < 0 || !state.live[next]) return;
  updateSelectedRequired(
    state,
    next,
    before.requiredNames,
    after.requiredNames,
  );
  if (state.injections) updateSelectedHandler(state, next, before, after);
  // A list that a type hid shows its value again in the same field, which `settleFlips` does not see.
  if (state.kind[next] === ARRAY && before.field === after.field)
    closeNames(state, next);
  updateSelectedOutput(state, next, before, after);
  if (state.kind[next] === LEAF) updateSelectedLeaf(state, next, before, after);
  else updateSelectedContainer(state, next, before, after);
  state.readingCandidates.add(next);
}
