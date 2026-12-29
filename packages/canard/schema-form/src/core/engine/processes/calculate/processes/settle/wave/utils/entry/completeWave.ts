import type { State } from '../../../../../structures/state/types/state';
import { publishWave } from '../publish/publishWave';
import { queueUnreached } from '../structure/queueUnreached';
import { checkDepth } from './checkDepth';
import { dropHiddenCarried } from './dropHiddenCarried';
import { grantEntries } from './grantEntries';
import { settleCuts } from './settleCuts';

/**
 * Supply the fields that appeared in a layout step and publish the result.
 * @param state - The state after the step.
 * @param isInput - Whether the step is the first one of the caller's input, whose values count only there.
 * @throws BudgetError when a field that shows lies deeper than it may.
 */
export function completeWave(state: State, isInput: boolean): void {
  if (state.work.carried.size > 0) dropHiddenCarried(state);
  grantEntries(state, isInput);
  if (state.work.deep.size > 0) checkDepth(state);
  if (state.work.cut.size + state.work.severed.size > 0) settleCuts(state);
  // What is left was written to a field that stays hidden in an object that goes on, so the field does not take it.
  if (state.work.parked.size > 0) state.work.parked.clear();
  // The rules of a row without a value observe the form in the wave to come, and the step after it ends the row.
  for (const array of state.work.overlong) state.work.layoutQueue.add(array);
  queueUnreached(state, state.work.reaches);
  state.work.reaches.clear();
  publishWave(state);
}
