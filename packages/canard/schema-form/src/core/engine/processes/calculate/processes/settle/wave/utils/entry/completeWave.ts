import { ARRAY } from '../../../../../structures/graph/constants/occurrenceKinds';
import type { State } from '../../../../../structures/state/types/state';
import { findLiveTwin } from '../../../../../structures/state/utils/selections/findLiveTwin';
import { publishWave } from '../publish/publishWave';
import { queueUnreached } from '../structure/queueUnreached';
import { checkDepth } from './checkDepth';
import { grantEntries } from './grantEntries';
import { keepPortion } from './keepPortion';
import { settleCuts } from './settleCuts';

/**
 * Supply the fields that appeared in a layout step and publish the result.
 * @param state - The state after the step.
 * @param isInput - Whether the step is the first one of the caller's input, whose values count only there.
 * @throws BudgetError when a field that shows lies deeper than it may.
 */
export function completeWave(state: State, isInput: boolean): void {
  grantEntries(state, isInput);
  if (state.work.deepFields.size > 0) checkDepth(state);
  if (state.work.cutContainers.size + state.work.severedFields.size > 0) settleCuts(state);
  // What is left was written to a field that stays hidden in a container that goes on, so the field does not take it. The rows of a list
  // that appeared in the step show with the next one.
  for (const [slot, written] of state.work.parkedValues)
    if (isLateRow(state, slot)) keepPortion(state, slot, written);
  state.work.parkedValues.clear();
  state.work.freshObjects = undefined;
  // The rules of a row without a value observe the form in the wave to come, and the step after it ends the row.
  for (const array of state.work.overlongLists) state.work.layoutQueue.add(array);
  queueUnreached(state, state.work.reaches);
  state.work.reaches.clear();
  publishWave(state);
}

/** Tell whether an address is a row of a list that took the place of what its address showed in this step. The row shows with the next one. */
function isLateRow(state: State, slot: number): boolean {
  const list = state.parent[slot];
  return (
    state.kind[list] === ARRAY &&
    state.live[list] &&
    !state.snapshot.live[list] &&
    findLiveTwin(state.snapshot, list) >= 0
  );
}
