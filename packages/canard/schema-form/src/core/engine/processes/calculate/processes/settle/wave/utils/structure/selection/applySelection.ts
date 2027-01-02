import {
  LEAF,
  OBJECT,
} from '../../../../../../structures/graph/constants/occurrenceKinds';
import type { SelectedFacts } from '../../../../../../structures/graph/types/selection';
import type { State } from '../../../../../../structures/state/types/state';
import { chooseByValue } from '../../../../../../structures/state/utils/selections/chooseByValue';
import { readWrittenSource } from '../../../../../../structures/state/utils/selections/readWrittenSource';
import { askLayout } from '../../../../utils/queue/askLayout';
import { closeNames } from '../closeNames';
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
  // What the address kept or was given chooses its place once it shows (`readShownSource`).
  const slot = state.slot[next];
  if (after.byValue && chooseByValue(after, readWrittenSource(state, slot)) !== after)
    askLayout(state, slot);
  // A value that a type hid shows again in the same field, which `settleFlips` does not see. A field that appears has yet to take one.
  if (
    after.byValue &&
    state.kind[next] !== OBJECT &&
    before.field === after.field &&
    state.snapshot.live[next]
  )
    closeNames(state, next);
  updateSelectedOutput(state, next, before, after);
  if (state.kind[next] === LEAF) updateSelectedLeaf(state, next, before, after);
  else updateSelectedContainer(state, next, before, after);
  state.readingCandidates.add(next);
}
