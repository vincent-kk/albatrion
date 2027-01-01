import type { State } from '../../../../../structures/state/types/state';
import { askLayout } from '../../../utils/queue/askLayout';
import { publishWave } from '../publish/publishWave';
import { queueUnreached } from '../structure/queueUnreached';
import { checkDepth } from './checkDepth';
import { grantEntries } from './grantEntries';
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
  // What is left was written to a field that stays hidden in an object that goes on, so the field does not take it, and the
  // place that value chose is asked for again.
  if (state.work.parkedValues.size > 0) {
    const slots = [...state.work.parkedValues.keys()];
    state.work.parkedValues.clear();
    for (const slot of slots) askLayout(state, slot);
  }
  state.work.freshObjects = undefined;
  // The rules of a row without a value observe the form in the wave to come, and the step after it ends the row.
  for (const array of state.work.overlongLists) state.work.layoutQueue.add(array);
  queueUnreached(state, state.work.reaches);
  state.work.reaches.clear();
  publishWave(state);
}
