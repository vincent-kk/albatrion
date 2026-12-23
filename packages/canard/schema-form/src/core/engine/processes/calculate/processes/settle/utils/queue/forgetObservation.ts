import type { State } from '../../../../structures/state/types/state';
import { journalWrite } from '../journal/journalWrite';

/**
 * Drop what the rules of an address last observed, so that the next observation counts as their first one.
 * @param state - The state; the observations are journaled.
 * @param slot - The address slot of a field that left or starts over.
 * @returns Whether there was an observation to drop.
 */
export function forgetObservation(state: State, slot: number): boolean {
  const hadFormula = state.key[slot] !== undefined;
  const hadHandler = state.injectKey[slot] !== undefined;
  if (hadFormula) {
    journalWrite(state, state.key, slot, state.key[slot]);
    state.key[slot] = undefined;
  }
  if (hadHandler) {
    journalWrite(state, state.injectKey, slot, state.injectKey[slot]);
    state.injectKey[slot] = undefined;
  }
  return hadFormula || hadHandler;
}
