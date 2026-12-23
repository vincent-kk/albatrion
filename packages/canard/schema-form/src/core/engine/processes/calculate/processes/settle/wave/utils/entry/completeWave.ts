import type { State } from '../../../../../structures/state/types/state';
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
  state.work.parked.clear();
  state.work.writtenExtents.clear();
  publishWave(state);
}
