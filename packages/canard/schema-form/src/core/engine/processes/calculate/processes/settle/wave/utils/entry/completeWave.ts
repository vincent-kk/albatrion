import type { State } from '../../../../../structures/state/types/state';
import { excludesContainer } from '../../../../../structures/state/utils/readings/excludesContainer';
import { touchChildren } from '../../../utils/queue/touchChildren';
import { publishWave } from '../publish/publishWave';
import type { FormCopy } from './firstReading/copyForm';
import { grantEntries } from './grantEntries';

/**
 * Supply the fields that appeared in a layout step and publish the result.
 * @param state - The state after the step.
 * @param isInput - Whether the step is the first one of the caller's input, whose values count only there.
 * @param form - The form the step was decided on, when rows may still arrive in it.
 */
export function completeWave(
  state: State,
  isInput: boolean,
  form?: FormCopy,
): void {
  grantEntries(state, isInput, form);
  // A value for an address that stays hidden is void as a source; a caller's one stays with its object.
  if (state.work.parked.size > 0) state.work.parked.clear();
  if (state.work.writtenExtents.size > 0) state.work.writtenExtents.clear();
  if (state.work.replaced.size > 0) state.work.replaced.clear();
  queueUnread(state);
  publishWave(state);
}
/** Queue the children the conditions of the step could not read, which appear with the next one. */
function queueUnread(state: State): void {
  for (const id of state.work.readExtents.keys())
    if (!excludesContainer(state, id)) touchChildren(state, id);
  state.work.readExtents.clear();
}
