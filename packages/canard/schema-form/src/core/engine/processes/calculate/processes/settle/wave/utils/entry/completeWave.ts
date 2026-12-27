import type { State } from '../../../../../structures/state/types/state';
import { publishWave } from '../publish/publishWave';
import { queueUnreached } from '../structure/queueUnreached';
import { grantEntries } from './grantEntries';

/**
 * Supply the fields that appeared in a layout step and publish the result.
 * @param state - The state after the step.
 * @param isInput - Whether the step is the first one of the caller's input, whose values count only there.
 */
export function completeWave(
  state: State,
  isInput: boolean,
): void {
  grantEntries(state, isInput);
  // A value for an address that stays hidden is void as a source; a caller's one stays with its object.
  if (state.work.parked.size > 0) state.work.parked.clear();
  if (state.work.writtenExtents.size > 0) state.work.writtenExtents.clear();
  if (state.work.replaced.size > 0) state.work.replaced.clear();
  // The rules of a row without a value observe the form in the wave to come, and the step after it ends the row.
  for (const array of state.work.overlong) state.work.layoutQueue.add(array);
  queueUnreached(state, state.work.reaches);
  state.work.reaches.clear();
  publishWave(state);
}
