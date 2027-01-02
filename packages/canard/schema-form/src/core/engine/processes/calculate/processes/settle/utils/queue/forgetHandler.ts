import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Drop what the handler of an address last observed, so that the next one to apply there runs.
 * @param state - The state; the observation is journaled.
 * @param slot - The address slot of a field that left, starts over or has no handler any more.
 */
export function forgetHandler(state: State, slot: number): void {
  if (state.injectKey[slot] === undefined) return;
  journalWrite(state, 'injectKey', slot);
  state.injectKey[slot] = undefined;
}
