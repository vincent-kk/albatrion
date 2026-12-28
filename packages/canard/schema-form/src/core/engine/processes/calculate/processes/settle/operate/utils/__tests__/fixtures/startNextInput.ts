import type { State } from '../../../../../../structures/state/types/state';
import { clearJournal } from '../../../../utils/journal/clearJournal';
import { createInputRecord } from '../../createInputRecord';

/**
 * End the input before for a test that gives a state its inputs without `operate`, which closes each of them
 * (`closeInput`).
 * @param state - The state; its record and its journal are empty after the call.
 */
export function startNextInput(state: State): void {
  Object.assign(state, createInputRecord(state));
  clearJournal(state);
}
